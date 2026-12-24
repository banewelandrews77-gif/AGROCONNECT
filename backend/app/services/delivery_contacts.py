from typing import Any, Dict, List, Optional
import logging
from sqlalchemy.orm import Session

from app.models.delivery import Delivery
from app.models.notification import Notification
from app.models.order import Order
from app.models.user import User
from app.services.crypto import decrypt_value
from app.services.email_service import send_email_message
from app.services.websocket import ws_manager

logger = logging.getLogger(__name__)


def extract_delivery_contacts(order: Optional[Order]) -> Dict[str, Any]:
    """Extract and decrypt buyer and participating farmer contacts from an Order."""
    if not order:
        return {
            "order_number": None,
            "buyer_name": None,
            "buyer_phone": None,
            "buyer_email": None,
            "delivery_address": "",
            "delivery_city": "",
            "delivery_location": "",
            "farmer_contacts": [],
            "farmer_name": None,
            "farmer_phone": None,
            "farmer_location": None,
        }

    buyer = order.buyer
    buyer_name = buyer.full_name if buyer else None
    buyer_email = buyer.email if buyer else None
    buyer_phone = decrypt_value(order.contact_phone) or (
        decrypt_value(buyer.phone_number) if buyer and buyer.phone_number else None
    )

    delivery_address = decrypt_value(order.delivery_address) or ""
    delivery_city = order.delivery_city or ""
    delivery_location = ", ".join(p for p in [delivery_address, delivery_city] if p).strip()

    seen_farmers: set[int] = set()
    farmer_contacts: List[Dict[str, Any]] = []
    for item in (order.items or []):
        farmer = item.farmer or (item.product.farmer if item.product else None)
        if not farmer or farmer.id in seen_farmers:
            continue
        seen_farmers.add(farmer.id)
        farmer_user = farmer.user
        farmer_phone = decrypt_value(farmer.phone) or (
            decrypt_value(farmer_user.phone_number) if farmer_user and farmer_user.phone_number else None
        )
        farmer_loc = (
            decrypt_value(farmer.location)
            or (decrypt_value(farmer_user.location) if farmer_user and farmer_user.location else None)
            or (item.product.location if item.product else None)
        )
        farmer_contacts.append(
            {
                "farmer_id": farmer.id,
                "farm_name": farmer.farm_name,
                "farmer_name": farmer_user.full_name if farmer_user else farmer.farm_name,
                "phone": farmer_phone or None,
                "email": farmer_user.email if farmer_user else None,
                "location": farmer_loc or None,
            }
        )

    if len(farmer_contacts) == 1:
        fc = farmer_contacts[0]
        farmer_name = (
            f"{fc['farmer_name']} ({fc['farm_name']})"
            if fc["farmer_name"] and fc["farmer_name"] != fc["farm_name"]
            else fc["farm_name"]
        )
        farmer_phone = fc["phone"]
        farmer_location = fc["location"]
    elif farmer_contacts:
        farmer_name = ", ".join(
            f"{fc['farm_name']}" for fc in farmer_contacts if fc.get("farm_name")
        ) or None
        farmer_phone = ", ".join(
            fc["phone"] for fc in farmer_contacts if fc.get("phone")
        ) or None
        farmer_location = ", ".join(
            dict.fromkeys(fc["location"] for fc in farmer_contacts if fc.get("location"))
        ) or None
    else:
        farmer_name = None
        farmer_phone = None
        farmer_location = None

    return {
        "order_number": order.order_number,
        "buyer_name": buyer_name,
        "buyer_phone": buyer_phone or None,
        "buyer_email": buyer_email,
        "delivery_address": delivery_address,
        "delivery_city": delivery_city,
        "delivery_location": delivery_location,
        "farmer_contacts": farmer_contacts,
        "farmer_name": farmer_name,
        "farmer_phone": farmer_phone,
        "farmer_location": farmer_location,
    }


def resolve_delivery_location(delivery: Delivery) -> str:
    """Return plaintext delivery destination even if legacy records stored enc: ciphertexts."""
    raw_loc = delivery.delivery_location or ""
    if delivery.order:
        decrypted_addr = decrypt_value(delivery.order.delivery_address) or ""
        city = delivery.order.delivery_city or ""
        if not raw_loc or "enc:" in raw_loc:
            return ", ".join(p for p in [decrypted_addr, city] if p).strip()
    if "enc:" in raw_loc:
        parts = [decrypt_value(part.strip()) or "" for part in raw_loc.split(",")]
        return ", ".join(p for p in parts if p).strip()
    return raw_loc


async def notify_transporters_for_delivery(
    db: Session,
    delivery: Delivery,
    order: Optional[Order] = None,
    assigned_agent: Optional[User] = None,
    event_kind: str = "PAYMENT_CONFIRMED",
) -> int:
    """
    Send both an in-app Notification (+ WebSocket push) and an Email dispatch sheet
    with Farmer & Buyer contacts to the assigned transporter or all active transporters.
    Returns the number of transporters notified.
    """
    order = order or delivery.order or db.query(Order).filter(Order.id == delivery.order_id).first()
    contacts = extract_delivery_contacts(order)
    order_label = contacts["order_number"] or f"ORD-{delivery.order_id}"
    pickup_label = contacts["farmer_location"] or delivery.pickup_location or "Farm Pickup Point"
    drop_label = contacts["delivery_location"] or resolve_delivery_location(delivery) or "Buyer Address"

    if assigned_agent is not None:
        recipients = [assigned_agent]
    elif delivery.delivery_agent_id:
        agent = db.query(User).filter(User.id == delivery.delivery_agent_id).first()
        recipients = [agent] if agent else []
    else:
        recipients = (
            db.query(User)
            .filter(User.role.in_(["delivery_agent", "transporter"]), User.is_active == True)
            .all()
        )

    # Deduplicate active recipients
    unique_recipients: List[User] = []
    seen_ids: set[int] = set()
    for user in recipients:
        if user and user.is_active and user.id not in seen_ids:
            seen_ids.add(user.id)
            unique_recipients.append(user)

    if not unique_recipients:
        return 0

    buyer_name = contacts["buyer_name"] or "Buyer"
    buyer_phone = contacts["buyer_phone"] or "Not provided"
    buyer_email = contacts["buyer_email"] or "Not provided"

    farmer_lines: List[str] = []
    for fc in contacts["farmer_contacts"]:
        farmer_lines.append(
            f"- {fc['farm_name']} ({fc['farmer_name'] or fc['farm_name']}) | "
            f"Phone: {fc['phone'] or 'Not provided'} | Email: {fc['email'] or 'N/A'} | "
            f"Pickup: {fc['location'] or pickup_label}"
        )
    if not farmer_lines:
        farmer_lines.append(
            f"- {contacts['farmer_name'] or 'Farmer'} | "
            f"Phone: {contacts['farmer_phone'] or 'Not provided'} | Pickup: {pickup_label}"
        )

    farmer_summary = contacts["farmer_name"] or "Farm Seller"
    farmer_phone_summary = contacts["farmer_phone"] or "See dispatch sheet"
    offer_link = f"/deliveries?delivery_id={delivery.id}"

    items_lines: List[str] = []
    item_names: List[str] = []
    if order and order.items:
        for item in order.items:
            prod_name = item.product.name if item.product else f"Product #{item.product_id}"
            item_names.append(prod_name)
            items_lines.append(f"- {prod_name} x{item.quantity} (GHS {item.subtotal_ghs:.2f})")

    if len(item_names) == 1:
        items_short = item_names[0]
    elif len(item_names) > 1:
        items_short = f"{item_names[0]} + {len(item_names) - 1} more item(s)"
    else:
        items_short = "farm produce"

    amount_str = f" (GHS {order.total_amount_ghs:.2f})" if order and order.total_amount_ghs else ""

    if event_kind == "ASSIGNED":
        title = f"Delivery Offer Assigned: {order_label}"
        lead = (
            f"You have been assigned to deliver {buyer_name}'s paid order {order_label} "
            f"({items_short}{amount_str}). Will you accept to deliver these items?"
        )
    else:
        title = f"New Delivery Request: {order_label}"
        lead = (
            f"{buyer_name} has purchased {items_short}{amount_str} (Order {order_label}) "
            f"and completed payment. Will you accept to deliver the items to the buyer?"
        )

    short_msg = (
        f"{lead} Route: {pickup_label} -> {drop_label}. "
        f"Choose Accept or Decline. "
        f"Farmer: {farmer_summary} ({farmer_phone_summary}). "
        f"Buyer: {buyer_name} ({buyer_phone})."
    )

    email_body = (
        f"{lead}\n\n"
        f"Please open AgroConnect to ACCEPT or DECLINE this delivery request.\n\n"
        f"Order Number: {order_label}\n"
        f"Pickup Location: {pickup_label}\n"
        f"Delivery Destination: {drop_label}\n\n"
        f"FARMER CONTACT(S):\n"
        + "\n".join(farmer_lines)
        + "\n\n"
        f"BUYER CONTACT:\n"
        f"- Name: {buyer_name}\n"
        f"- Phone: {buyer_phone}\n"
        f"- Email: {buyer_email}\n"
        f"- Address: {drop_label}\n\n"
        + ("ITEMS:\n" + "\n".join(items_lines) + "\n\n" if items_lines else "")
        + "Open the Transporter Hub in AgroConnect to Accept or Decline this delivery."
    )

    notified_ids: List[int] = []
    for transporter in unique_recipients:
        db.add(
            Notification(
                user_id=transporter.id,
                title=title,
                message=short_msg,
                link=offer_link,
            )
        )
        notified_ids.append(transporter.id)

    db.commit()

    for transporter in unique_recipients:
        try:
            await ws_manager.send_personal_message(
                {
                    "type": "notification",
                    "category": "DELIVERY",
                    "title": title,
                    "message": short_msg,
                    "link": offer_link,
                    "delivery_id": delivery.id,
                    "order_id": delivery.order_id,
                    "order_number": order_label,
                },
                transporter.id,
            )
        except Exception as ws_exc:
            logger.warning(f"Failed WS push to transporter {transporter.id}: {ws_exc}")

        if transporter.email:
            try:
                send_email_message(
                    db=db,
                    recipient_email=transporter.email,
                    recipient_user_id=transporter.id,
                    subject=f"[AgroConnect Dispatch] {title}",
                    body_text=email_body,
                    category="DELIVERY",
                )
            except Exception as email_exc:
                logger.warning(f"Failed email alert to transporter {transporter.email}: {email_exc}")

    return len(notified_ids)


async def notify_delivery_decision_outcome(
    db: Session,
    delivery: Delivery,
    transporter: User,
    decision: str,
    reason: Optional[str] = None,
) -> None:
    """
    Mark matching offer notification as read for the responding transporter and
    notify the Buyer (on ACCEPT) or Admins (if delivery becomes DECLINED).
    """
    order = delivery.order or db.query(Order).filter(Order.id == delivery.order_id).first()
    contacts = extract_delivery_contacts(order)
    order_label = contacts["order_number"] or f"ORD-{delivery.order_id}"
    pickup_label = contacts["farmer_location"] or delivery.pickup_location or "Farm Pickup"
    offer_link = f"/deliveries?delivery_id={delivery.id}"

    # Mark matching offer notifications read for this transporter
    (
        db.query(Notification)
        .filter(
            Notification.user_id == transporter.id,
            Notification.is_read == False,
            Notification.link.in_([offer_link, "/deliveries"]),
        )
        .update({"is_read": True}, synchronize_session=False)
    )

    ws_pushes: List[tuple[int, Dict[str, Any]]] = []

    if decision == "ACCEPT" and order and order.buyer_id:
        buyer_title = f"Transporter Accepted Delivery: {order_label}"
        buyer_msg = (
            f"{transporter.full_name} accepted the delivery for order {order_label} "
            f"and will pick up your items from {pickup_label}."
        )
        db.add(
            Notification(
                user_id=order.buyer_id,
                title=buyer_title,
                message=buyer_msg,
                link="/orders",
            )
        )
        ws_pushes.append(
            (
                order.buyer_id,
                {
                    "type": "notification",
                    "category": "ORDER",
                    "title": buyer_title,
                    "message": buyer_msg,
                    "link": "/orders",
                    "delivery_id": delivery.id,
                    "order_id": delivery.order_id,
                },
            )
        )
    elif decision == "DECLINE" and delivery.status == "DECLINED":
        admins = db.query(User).filter(User.role == "admin", User.is_active == True).all()
        reason_suffix = f" ({reason.strip()})" if reason and reason.strip() else ""
        admin_title = f"Delivery Offer Declined: {order_label}"
        admin_msg = (
            f"{transporter.full_name} declined delivery {order_label}{reason_suffix}. "
            f"Please assign another transporter in the Admin Portal."
        )
        for admin_user in admins:
            db.add(
                Notification(
                    user_id=admin_user.id,
                    title=admin_title,
                    message=admin_msg,
                    link="/admin",
                )
            )
            ws_pushes.append(
                (
                    admin_user.id,
                    {
                        "type": "notification",
                        "category": "DELIVERY",
                        "title": admin_title,
                        "message": admin_msg,
                        "link": "/admin",
                        "delivery_id": delivery.id,
                        "order_id": delivery.order_id,
                    },
                )
            )

    db.commit()

    for target_id, payload in ws_pushes:
        try:
            await ws_manager.send_personal_message(payload, target_id)
        except Exception as exc:
            logger.warning(f"Failed WS push to user {target_id}: {exc}")
