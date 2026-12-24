import re
from typing import List, Optional
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.database import get_db
from app.models.user import User
from app.models.product import Product
from app.models.order import Order
from app.models.live import LiveStream
from app.schemas.product import ProductOut
from app.routers.products import format_product_out
from app.services.auth import get_optional_current_user
from app.services.recommender import recommender_service

router = APIRouter(prefix="/chatbot", tags=["AgroBot Assistant"])

GHANA_REGION_NAMES = [
    "Greater Accra",
    "Ashanti",
    "Western North",
    "Western",
    "Central",
    "Eastern",
    "Volta",
    "Oti",
    "Northern",
    "Savannah",
    "North East",
    "Upper East",
    "Upper West",
    "Bono East",
    "Bono",
    "Ahafo",
    "Takoradi",
    "Kumasi",
    "Accra",
    "Tamale",
    "Cape Coast",
    "Techiman",
    "Sunyani",
    "Ho",
]

CATEGORY_KEYWORDS = {
    "Tubers & Roots": ["tuber", "tubers", "root", "roots", "yam", "plantain", "cassava", "cocoyam", "potato"],
    "Vegetables": ["vegetable", "vegetables", "veggie", "tomato", "tomatoes", "pepper", "onion", "okro", "okra", "garden egg", "cabbage", "lettuce", "carrot"],
    "Fruits": ["fruit", "fruits", "pineapple", "mango", "orange", "pawpaw", "papaya", "banana", "watermelon", "coconut", "avocado"],
    "Grains & Cereals": ["grain", "grains", "cereal", "cereals", "rice", "maize", "corn", "millet", "sorghum", "beans", "cowpea", "groundnut"],
    "Spices": ["spice", "spices", "ginger", "garlic", "turmeric", "dawadawa", "clove", "chili"],
}

STOP_WORDS = {
    "i", "me", "my", "we", "you", "want", "need", "looking", "for", "find", "show",
    "search", "get", "buy", "some", "any", "the", "a", "an", "in", "from", "at",
    "to", "of", "and", "or", "is", "are", "with", "under", "below", "less", "than",
    "around", "budget", "ghs", "cedis", "cedi", "ghc", "please", "can", "have",
    "do", "cheap", "cheapest", "affordable", "best", "fresh", "available", "produce",
    "price", "prices", "how", "much", "cost", "what", "whats", "region", "near",
}


class ChatAction(BaseModel):
    label: str
    href: str


class ChatbotRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)
    region: Optional[str] = None


class ChatbotResponse(BaseModel):
    reply: str
    intent: str
    products: List[ProductOut] = []
    suggestions: List[str] = []
    actions: List[ChatAction] = []


def _extract_max_budget(text: str) -> Optional[float]:
    match = re.search(
        r"(?:under|below|less\s+than|max|budget(?:\s+of)?|within)\s*(?:gh[₵c]?|₵)?\s*(\d+(?:\.\d+)?)",
        text,
        re.IGNORECASE,
    )
    if match:
        return float(match.group(1))
    return None


def _extract_region(text: str, fallback_region: Optional[str] = None) -> Optional[str]:
    lower = text.lower()
    for reg in GHANA_REGION_NAMES:
        if reg.lower() in lower:
            return reg
    if fallback_region and fallback_region != "All":
        return fallback_region
    return None


def _extract_category(text: str) -> Optional[str]:
    lower = text.lower()
    for cat, keywords in CATEGORY_KEYWORDS.items():
        if any(kw in lower for kw in keywords):
            return cat
    return None


def _extract_search_terms(text: str, region: Optional[str]) -> List[str]:
    cleaned = re.sub(r"[^\w\s]", " ", text.lower())
    tokens = [t for t in cleaned.split() if len(t) >= 2 and t not in STOP_WORDS]
    if region:
        region_tokens = set(region.lower().split())
        tokens = [t for t in tokens if t not in region_tokens]
    # Remove pure numbers (usually budget amounts)
    tokens = [t for t in tokens if not t.isdigit()]
    return tokens


@router.post("/ask", response_model=ChatbotResponse)
def ask_agrobot(
    payload: ChatbotRequest,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    """
    Intelligent AgroBot assistant backed by live AgroConnect marketplace, order,
    live-stream, and recommendation data.
    """
    raw_msg = payload.message.strip()
    lower = raw_msg.lower()
    first_name = current_user.full_name.split()[0] if current_user and current_user.full_name else None
    greeting_prefix = f"Hi {first_name}! " if first_name else "Akwaaba! "

    # 1. Greeting / Identity
    if re.fullmatch(r"(hi|hello|hey|akwaaba|good\s*(morning|afternoon|evening)|help|menu|start)[!.\s]*", lower):
        total_products = (
            db.query(Product)
            .filter(Product.availability_status == "available", Product.approval_status == "APPROVED")
            .count()
        )
        live_count = db.query(LiveStream).filter(LiveStream.status == "LIVE").count()
        live_note = (
            f" There {'is' if live_count == 1 else 'are'} currently **{live_count} live farm broadcast{'s' if live_count != 1 else ''}** streaming!"
            if live_count > 0
            else ""
        )
        return ChatbotResponse(
            reply=(
                f"{greeting_prefix}I'm **AgroBot**, your AgroConnect shopping & farm assistant. "
                f"We have **{total_products} verified farm listing{'s' if total_products != 1 else ''}** available across Ghana.{live_note}\n\n"
                "Ask me to find produce by name, region, or budget, track your orders, or learn how selling & Paystack escrow work."
            ),
            intent="greeting",
            suggestions=[
                "Show cheapest fresh produce",
                "Recommend produce for me",
                "Any live farms right now?",
                "How does Paystack escrow work?",
            ],
            actions=[ChatAction(label="Watch Live Farms", href="/live")] if live_count > 0 else [],
        )

    # 2. Order & Delivery Tracking
    if any(k in lower for k in ["track", "my order", "order status", "where is my", "delivery status", "dispatch"]):
        if not current_user:
            return ChatbotResponse(
                reply=(
                    "To track your orders and view live GPS transporter breadcrumbs, please sign in to your AgroConnect account first."
                ),
                intent="order_tracking_auth_required",
                suggestions=["Show available produce", "How does delivery work?"],
                actions=[
                    ChatAction(label="Sign In", href="/login"),
                    ChatAction(label="Create Account", href="/register"),
                ],
            )

        orders = (
            db.query(Order)
            .filter(Order.buyer_id == current_user.id)
            .order_by(Order.created_at.desc())
            .limit(3)
            .all()
        )
        if not orders:
            return ChatbotResponse(
                reply=(
                    f"{greeting_prefix}You don't have any placed orders yet. "
                    "Browse fresh listings or ask me to recommend farm produce to get started!"
                ),
                intent="order_tracking_empty",
                suggestions=["Recommend produce for me", "Show cheapest fresh produce"],
                actions=[ChatAction(label="Browse Marketplace", href="/")],
            )

        lines = []
        for o in orders:
            deliv_status = f" • Delivery: {o.delivery.status.replace('_', ' ')}" if o.delivery else ""
            lines.append(
                f"• **#{o.order_number}** — GH₵ {o.total_amount_ghs:.2f} • Order: **{o.order_status.replace('_', ' ')}** ({o.payment_status}){deliv_status}"
            )
        return ChatbotResponse(
            reply=f"Here are your most recent AgroConnect orders:\n\n" + "\n".join(lines),
            intent="order_tracking",
            suggestions=["Recommend produce for me", "How does Paystack escrow work?"],
            actions=[
                ChatAction(label="View All Orders", href="/orders"),
                ChatAction(label="Open GPS Tracking", href="/deliveries"),
            ],
        )

    # 3. Live Streams inquiry
    if any(k in lower for k in ["live", "stream", "broadcast", "video", "watch farm"]):
        live_streams = db.query(LiveStream).filter(LiveStream.status == "LIVE").all()
        if live_streams:
            stream_lines = [
                f"• **{s.title}** by {s.farmer.farm_name if s.farmer else 'Local Farm'} ({s.farmer.location if s.farmer else 'Ghana'})"
                for s in live_streams[:4]
            ]
            return ChatbotResponse(
                reply=(
                    f"Yes! **{len(live_streams)} farm{'s are' if len(live_streams) != 1 else ' is'} live right now**:\n\n"
                    + "\n".join(stream_lines)
                    + "\n\nTap below to watch the harvest live and buy attached produce directly."
                ),
                intent="live_streams",
                suggestions=["Recommend produce for me", "Show cheapest fresh produce"],
                actions=[ChatAction(label="Watch Live Broadcasts", href="/live")],
            )
        return ChatbotResponse(
            reply=(
                "No farms are broadcasting live at this exact moment, but farmers stream harvest walkthroughs daily on **AgroConnect Live**! "
                "Meanwhile, you can shop verified listings ready for immediate dispatch."
            ),
            intent="live_streams_none",
            suggestions=["Recommend produce for me", "Find tubers & plantain"],
            actions=[ChatAction(label="Visit AgroConnect Live", href="/live")],
        )

    # 4. Selling / Farmer onboarding
    if any(k in lower for k in ["sell", "become a farmer", "upload produce", "add product", "farmer hub", "payout", "subaccount"]):
        return ChatbotResponse(
            reply=(
                "Selling on **AgroConnect** is fast and transparent:\n\n"
                "1. Register or sign in with a **Farmer** account.\n"
                "2. Set up your **Paystack Subaccount** (Mobile Money or Bank) in the Farmer Hub.\n"
                "3. Upload your produce with photos, unit price (GH₵), and stock quantity.\n"
                "4. Once Admin-approved, buyers across all 16 Ghana regions can order—and Paystack splits **95%** directly to you upon payment!"
            ),
            intent="farmer_onboarding",
            suggestions=["How does Paystack escrow work?", "Show available produce"],
            actions=[
                ChatAction(
                    label="Open Farmer Hub" if (current_user and current_user.role == "farmer") else "Register as Farmer",
                    href="/farmer" if (current_user and current_user.role == "farmer") else "/register",
                )
            ],
        )

    # 5. Paystack / Payment / Escrow / Delivery info
    if any(k in lower for k in ["paystack", "payment", "pay", "momo", "mobile money", "escrow", "commission", "fee", "safe", "delivery work"]):
        return ChatbotResponse(
            reply=(
                "AgroConnect uses **Paystack Split Settlement** for safe Ghanaian Mobile Money (MTN, Telecel, AT) and card payments:\n\n"
                "• **Direct Farmer Split**: 95% goes to the verified farmer's subaccount and 5% supports platform operations & GPS logistics.\n"
                "• **Live Dispatch Tracking**: Assigned transporters update pickup and highway GPS milestones in real time.\n"
                "• **Verified Quality**: Every farm listing is reviewed before appearing on the marketplace."
            ),
            intent="payments_info",
            suggestions=["Track my order", "Recommend produce for me", "How do I sell on AgroConnect?"],
            actions=[ChatAction(label="Open GPS Tracking", href="/deliveries")],
        )

    # 6. AI Recommendations request
    if any(k in lower for k in ["recommend", "suggest", "popular", "trending", "best pick", "ai pick"]):
        recs = recommender_service.get_recommendations(
            db=db,
            user_id=current_user.id if current_user else None,
            limit=4,
        )
        if recs:
            return ChatbotResponse(
                reply=(
                    "Here are our top **AI-curated produce picks** based on freshness, popularity, and marketplace relevance:"
                ),
                intent="recommendations",
                products=[format_product_out(p, db) for p in recs],
                suggestions=["Show cheapest fresh produce", "Any live farms right now?"],
            )

    # 7. Product Search / Price / Region / Category Lookup
    region_match = _extract_region(raw_msg, payload.region)
    category_match = _extract_category(raw_msg)
    max_budget = _extract_max_budget(raw_msg)
    wants_cheapest = any(w in lower for w in ["cheap", "cheapest", "affordable", "lowest", "budget"])
    search_terms = _extract_search_terms(raw_msg, region_match)

    query = db.query(Product).filter(
        Product.availability_status == "available",
        Product.approval_status == "APPROVED",
    )

    if max_budget is not None:
        query = query.filter(Product.price_pesewas <= int(max_budget * 100))

    if region_match:
        query = query.filter(Product.location.ilike(f"%{region_match}%"))

    if category_match and not search_terms:
        query = query.filter(Product.category.ilike(f"%{category_match}%"))
    elif search_terms:
        term_filters = []
        for term in search_terms[:4]:
            term_filters.append(Product.name.ilike(f"%{term}%"))
            term_filters.append(Product.category.ilike(f"%{term}%"))
            term_filters.append(Product.description.ilike(f"%{term}%"))
        if category_match:
            term_filters.append(Product.category.ilike(f"%{category_match}%"))
        query = query.filter(or_(*term_filters))

    if wants_cheapest or max_budget is not None:
        query = query.order_by(Product.price_pesewas.asc())
    else:
        query = query.order_by(Product.created_at.desc())

    matched_products = query.limit(4).all()

    if matched_products:
        filter_notes = []
        if category_match:
            filter_notes.append(category_match)
        if region_match:
            filter_notes.append(f"in {region_match}")
        if max_budget is not None:
            filter_notes.append(f"under GH₵ {max_budget:.0f}")
        elif wants_cheapest:
            filter_notes.append("sorted by lowest price")

        summary = f" ({', '.join(filter_notes)})" if filter_notes else ""
        return ChatbotResponse(
            reply=(
                f"I found **{len(matched_products)} fresh listing{'s' if len(matched_products) != 1 else ''}**{summary}. "
                "Tap any card below to inspect or add straight to your cart:"
            ),
            intent="product_search",
            products=[format_product_out(p, db) for p in matched_products],
            suggestions=[
                "Show cheapest fresh produce",
                "Any live farms right now?",
                "Track my order",
            ],
        )

    # Fallback when no exact product match
    fallback_recs = recommender_service.get_recommendations(
        db=db,
        user_id=current_user.id if current_user else None,
        limit=3,
    )
    if fallback_recs:
        return ChatbotResponse(
            reply=(
                f"I couldn't find an exact listing matching \"{raw_msg}\", "
                "but here are available harvests you might like right now:"
            ),
            intent="fallback_recommendations",
            products=[format_product_out(p, db) for p in fallback_recs],
            suggestions=[
                "Show cheapest fresh produce",
                "Find vegetables",
                "How do I sell on AgroConnect?",
            ],
        )

    return ChatbotResponse(
        reply=(
            "I couldn't find matching approved listings right now. "
            "You can explore AgroConnect Live streams, or ask me about **Paystack payments**, **delivery tracking**, or **selling produce**!"
        ),
        intent="no_results",
        suggestions=[
            "Any live farms right now?",
            "How does Paystack escrow work?",
            "How do I sell on AgroConnect?",
        ],
        actions=[ChatAction(label="Visit AgroConnect Live", href="/live")],
    )
