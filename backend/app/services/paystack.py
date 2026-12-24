import hmac
import hashlib
import json
import uuid
from typing import Dict, Any, List, Optional
import httpx
from sqlalchemy.orm import Session

from app.config import settings
from app.models.order import Order
from app.models.payment import Payment, PaymentSplit
from app.models.farmer import FarmerPaymentAccount
from app.services.crypto import decrypt_value
from app.services.delivery_contacts import notify_transporters_for_delivery
from app.services.email_service import get_effective_paystack_config, send_email_message

PAYSTACK_BASE_URL = "https://api.paystack.co"

class PaystackService:
    def __init__(self):
        self.secret_key = settings.PAYSTACK_SECRET_KEY
        self.public_key = settings.PAYSTACK_PUBLIC_KEY
        self.commission_percent = settings.PLATFORM_COMMISSION_PERCENT

    def _get_config(self, db: Optional[Session] = None) -> Dict[str, Any]:
        return get_effective_paystack_config(db)

    def verify_webhook_signature(self, payload_bytes: bytes, signature_header: str, db: Optional[Session] = None) -> bool:
        if not signature_header:
            return False
        secret = self._get_config(db)["secret_key"]
        computed_signature = hmac.new(
            secret.encode('utf-8'),
            payload_bytes,
            hashlib.sha512
        ).hexdigest()
        return hmac.compare_digest(computed_signature, signature_header)

    async def test_credentials(self, secret_key: str) -> Dict[str, Any]:
        if not secret_key or secret_key.startswith("sk_test_placeholder"):
            return {"valid": False, "mode": "sandbox", "message": "Placeholder key active (sandbox mode)."}
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(
                    f"{PAYSTACK_BASE_URL}/bank?currency=GHS",
                    headers={"Authorization": f"Bearer {secret_key}"}
                )
                if resp.status_code == 200:
                    data = resp.json()
                    banks_count = len(data.get("data", []))
                    return {
                        "valid": True,
                        "mode": "live" if secret_key.startswith("sk_live_") else "test",
                        "message": f"Paystack account verified ({banks_count} Ghana banks/MoMo channels available)."
                    }
                return {"valid": False, "mode": "invalid", "message": f"Paystack returned HTTP {resp.status_code}."}
        except Exception as e:
            return {"valid": False, "mode": "error", "message": f"Network error verifying Paystack key: {e}"}

    async def create_farmer_subaccount(
        self,
        business_name: str,
        settlement_bank: str,
        account_number: str,
        percentage_charge: float = 0.0,
        db: Optional[Session] = None
    ) -> Dict[str, Any]:
        """
        Create a Paystack Subaccount for automatic payout splits to the farmer.
        """
        cfg = self._get_config(db)
        secret_key = cfg["secret_key"]
        if secret_key and not secret_key.startswith("sk_test_placeholder"):
            headers = {
                "Authorization": f"Bearer {secret_key}",
                "Content-Type": "application/json"
            }
            data = {
                "business_name": business_name,
                "settlement_bank": settlement_bank,
                "account_number": account_number,
                "percentage_charge": percentage_charge
            }
            try:
                async with httpx.AsyncClient() as client:
                    resp = await client.post(f"{PAYSTACK_BASE_URL}/subaccount", json=data, headers=headers)
                    if resp.status_code in [200, 201]:
                        result = resp.json()
                        return result.get("data", {})
            except Exception as e:
                print(f"Paystack API error: {e}")

        # Simulated subaccount code for demonstration / sandbox test
        fake_code = f"ACCT_sub_{uuid.uuid4().hex[:10]}"
        return {
            "subaccount_code": fake_code,
            "business_name": business_name,
            "settlement_bank": settlement_bank,
            "account_number": account_number,
            "id": 1001,
            "active": True
        }

    async def initialize_payment(
        self,
        db: Session,
        order: Order,
        callback_url: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Derives participating farmers from order items, computes farmer payouts vs
        platform commission in minor units (pesewas), and initializes payment.
        """
        reference = f"AGC-{order.id}-{uuid.uuid4().hex[:8].upper()}"
        total_amount_pesewas = order.total_amount_pesewas

        # Group items by farmer
        farmer_item_totals: Dict[int, int] = {}
        for item in order.items:
            farmer_item_totals[item.farmer_id] = farmer_item_totals.get(item.farmer_id, 0) + item.subtotal_pesewas

        # Check if payment already exists for this order
        payment = db.query(Payment).filter(Payment.order_id == order.id).first()
        if not payment:
            payment = Payment(
                order_id=order.id,
                reference=reference,
                amount_pesewas=total_amount_pesewas,
                currency="GHS",
                status="PENDING",
                authorization_url="",
                access_code=""
            )
            db.add(payment)
            db.flush()
        else:
            payment.reference = reference
            payment.amount_pesewas = total_amount_pesewas
            payment.status = "PENDING"
            # Clear old splits for fresh recalculation
            db.query(PaymentSplit).filter(PaymentSplit.payment_id == payment.id).delete()
            db.flush()

        splits_info: List[Dict[str, Any]] = []

        cfg = self._get_config(db)
        secret_key = cfg["secret_key"]
        commission_percent = cfg["commission_percent"]

        # Calculate splits for each participating farmer
        for farmer_id, farmer_subtotal in farmer_item_totals.items():
            # Check farmer payout account
            payout_account = db.query(FarmerPaymentAccount).filter(
                FarmerPaymentAccount.farmer_id == farmer_id,
                FarmerPaymentAccount.is_active == True
            ).first()

            subaccount_code = payout_account.subaccount_code if payout_account else f"ACCT_demo_{farmer_id}"
            
            # Commission calculation (e.g. 5%)
            platform_fee = int(farmer_subtotal * (commission_percent / 100.0))
            farmer_share = farmer_subtotal - platform_fee

            split_entry = PaymentSplit(
                payment_id=payment.id,
                farmer_id=farmer_id,
                subaccount_code=subaccount_code,
                farmer_share_pesewas=farmer_share,
                platform_fee_pesewas=platform_fee,
                settlement_status="PENDING"
            )
            db.add(split_entry)
            splits_info.append({
                "farmer_id": farmer_id,
                "subaccount_code": subaccount_code,
                "farmer_share_pesewas": farmer_share,
                "farmer_share_ghs": farmer_share / 100.0,
                "platform_fee_pesewas": platform_fee,
                "platform_fee_ghs": platform_fee / 100.0,
                "settlement_status": "PENDING"
            })

        # Check if live Paystack credentials exist
        if secret_key and not secret_key.startswith("sk_test_placeholder"):
            headers = {
                "Authorization": f"Bearer {secret_key}",
                "Content-Type": "application/json"
            }
            payload = {
                "email": order.buyer.email,
                "amount": total_amount_pesewas,
                "currency": "GHS",
                "reference": reference,
                "callback_url": callback_url or "http://localhost:3000/orders"
            }
            if len(splits_info) == 1:
                sub_code = splits_info[0]["subaccount_code"]
                if sub_code.startswith("ACCT_") and not sub_code.startswith(("ACCT_sub_", "ACCT_demo_")):
                    payload["subaccount"] = sub_code
                    payload["transaction_charge"] = splits_info[0]["platform_fee_pesewas"]

            try:
                async with httpx.AsyncClient(timeout=15.0) as client:
                    resp = await client.post(f"{PAYSTACK_BASE_URL}/transaction/initialize", json=payload, headers=headers)
                    if resp.status_code != 200 and "subaccount" in payload:
                        # Retry without subaccount so stale/test subaccounts never block live checkout
                        fallback_payload = {k: v for k, v in payload.items() if k not in ("subaccount", "transaction_charge")}
                        resp = await client.post(f"{PAYSTACK_BASE_URL}/transaction/initialize", json=fallback_payload, headers=headers)

                    if resp.status_code == 200:
                        data = resp.json().get("data", {})
                        payment.authorization_url = data.get("authorization_url", "")
                        payment.access_code = data.get("access_code", "")
                        db.commit()
                        return {
                            "authorization_url": payment.authorization_url,
                            "access_code": payment.access_code,
                            "reference": reference,
                            "amount_pesewas": total_amount_pesewas,
                            "amount_ghs": total_amount_pesewas / 100.0,
                            "currency": "GHS",
                            "splits": splits_info
                        }
                    if secret_key.startswith("sk_live_"):
                        err_msg = resp.json().get("message", f"HTTP {resp.status_code}")
                        raise ValueError(f"Paystack live initialization failed: {err_msg}")
            except ValueError:
                raise
            except Exception as e:
                print(f"Paystack API init failed: {e}")
                if secret_key.startswith("sk_live_"):
                    raise ValueError(f"Unable to reach Paystack live gateway: {e}")

        # Demo / Sandbox simulation fallback (Direct interactive checkout link)
        mock_auth_url = f"http://localhost:3000/orders?paystack_ref={reference}&amount={total_amount_pesewas}"
        mock_access_code = f"acc_{uuid.uuid4().hex[:12]}"

        payment.authorization_url = mock_auth_url
        payment.access_code = mock_access_code
        db.commit()

        return {
            "authorization_url": mock_auth_url,
            "access_code": mock_access_code,
            "reference": reference,
            "amount_pesewas": total_amount_pesewas,
            "amount_ghs": total_amount_pesewas / 100.0,
            "currency": "GHS",
            "splits": splits_info
        }

    async def verify_transaction(self, db: Session, reference: str) -> Dict[str, Any]:
        """
        Verify transaction status server-side, confirm order, and allocate settlements.
        """
        from datetime import datetime, timezone
        from app.models.delivery import Delivery

        payment = db.query(Payment).filter(Payment.reference == reference).first()
        if not payment:
            return {"status": "FAILED", "message": "Payment record not found"}

        order = payment.order
        if payment.status == "SUCCESSFUL":
            return {
                "reference": reference,
                "status": "SUCCESSFUL",
                "amount_pesewas": payment.amount_pesewas,
                "amount_ghs": payment.amount_pesewas / 100.0,
                "paid_at": payment.paid_at,
                "order_id": order.id,
                "order_status": order.order_status
            }

        # Check Paystack API if live
        is_successful = False
        paid_at = datetime.now(timezone.utc)
        gateway_resp = "Approved"
        paystack_tx_status = ""
        failure_reason = ""

        secret_key = self._get_config(db)["secret_key"]
        if secret_key and not secret_key.startswith("sk_test_placeholder"):
            headers = {"Authorization": f"Bearer {secret_key}"}
            try:
                async with httpx.AsyncClient(timeout=15.0) as client:
                    resp = await client.get(f"{PAYSTACK_BASE_URL}/transaction/verify/{reference}", headers=headers)
                    resp_json = resp.json() if resp.content else {}
                    if resp.status_code == 200:
                        data = resp_json.get("data", {})
                        paystack_tx_status = str(data.get("status") or "").lower()
                        gateway_resp = str(data.get("gateway_response") or paystack_tx_status or "")
                        if paystack_tx_status == "success":
                            is_successful = True
                        elif paystack_tx_status in ("abandoned", "ongoing", "pending", "queued"):
                            failure_reason = (
                                "Payment has not been completed on Paystack yet. "
                                "Click 'Pay Now on Paystack' to authorize your MoMo or Card payment first, then verify."
                            )
                        else:
                            failure_reason = f"Paystack status: {paystack_tx_status} ({gateway_resp or 'declined'})"
                    else:
                        failure_reason = resp_json.get("message") or f"Paystack verification returned HTTP {resp.status_code}"
            except Exception as e:
                print(f"Paystack verification call error: {e}")
                failure_reason = f"Could not verify transaction with Paystack gateway: {e}"
        else:
            # Under test simulation mode: confirm success
            is_successful = True

        if is_successful:
            payment.status = "SUCCESSFUL"
            payment.paid_at = paid_at
            payment.paystack_response = json.dumps({"gateway_response": gateway_resp, "status": "success"})
            
            # Transition Order: PENDING -> CONFIRMED
            order.payment_status = "SUCCESSFUL"
            order.order_status = "CONFIRMED"

            # Update Payment Splits to SETTLED
            for split in payment.splits:
                split.settlement_status = "SETTLED"

            # Auto-create Delivery record if not already created (PRD Section 12)
            delivery = db.query(Delivery).filter(Delivery.order_id == order.id).first()
            if not delivery:
                pickup_loc = order.items[0].product.location if order.items and order.items[0].product else "AgroConnect Hub"
                plain_addr = decrypt_value(order.delivery_address) or ""
                plain_dest = ", ".join(p for p in [plain_addr, order.delivery_city or ""] if p).strip()
                delivery = Delivery(
                    order_id=order.id,
                    status="ASSIGNED",
                    pickup_location=pickup_loc,
                    delivery_location=plain_dest or order.delivery_city or "Buyer Address",
                )
                db.add(delivery)

            db.commit()
            db.refresh(delivery)

            # Notify transporter(s) via both in-app notification + email with farmer & buyer contacts
            try:
                await notify_transporters_for_delivery(
                    db=db,
                    delivery=delivery,
                    order=order,
                    event_kind="PAYMENT_CONFIRMED",
                )
            except Exception:
                pass

            # Dispatch confirmation email to buyer
            try:
                if order.buyer and order.buyer.email:
                    send_email_message(
                        db=db,
                        recipient_email=order.buyer.email,
                        recipient_user_id=order.buyer_id,
                        subject=f"Payment Receipt & Order Confirmed: #{order.order_number}",
                        body_text=(
                            f"Hello {order.buyer.full_name},\n\n"
                            f"Your Paystack payment of GHS {payment.amount_pesewas / 100.0:.2f} "
                            f"(Reference: {reference}) was confirmed!\n"
                            f"Order #{order.order_number} is now scheduled for farm packaging and transporter dispatch to {order.delivery_city}.\n\n"
                            f"Thank you for shopping directly with AGROCONNECT Ghana."
                        ),
                        category="ORDER",
                    )
            except Exception:
                pass

            return {
                "reference": reference,
                "status": "SUCCESSFUL",
                "amount_pesewas": payment.amount_pesewas,
                "amount_ghs": payment.amount_pesewas / 100.0,
                "gateway_response": gateway_resp,
                "paid_at": paid_at,
                "order_id": order.id,
                "order_status": order.order_status
            }
        else:
            is_still_pending = paystack_tx_status in ("abandoned", "ongoing", "pending", "queued")
            payment.status = "PENDING" if is_still_pending else "FAILED"
            order.payment_status = "PENDING" if is_still_pending else "FAILED"
            db.commit()
            return {
                "reference": reference,
                "status": "PENDING" if is_still_pending else "FAILED",
                "amount_pesewas": payment.amount_pesewas,
                "amount_ghs": payment.amount_pesewas / 100.0,
                "order_id": order.id,
                "order_status": order.order_status,
                "message": failure_reason or "Payment verification unsuccessful",
            }

paystack_service = PaystackService()
