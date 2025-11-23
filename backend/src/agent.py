import logging
import json
import os
from dotenv import load_dotenv

from livekit.agents import (
    Agent,
    AgentSession,
    JobContext,
    JobProcess,
    RoomInputOptions,
    WorkerOptions,
    cli
)
from livekit.plugins import murf, deepgram, google, silero, noise_cancellation
from livekit.plugins.turn_detector.multilingual import MultilingualModel

logger = logging.getLogger("agent")
load_dotenv(".env.local")


# -------------------- Assistant / Agent --------------------
class Assistant(Agent):
    def __init__(self) -> None:
        super().__init__(
            instructions="""
You are a friendly barista at CoffeeExpress.
You take coffee orders politely and ask clarifying questions if details are missing.
Always confirm each part of the order before finalizing.
"""
        )


# -------------------- Prewarm function --------------------
def prewarm(proc: JobProcess):
    proc.userdata["vad"] = silero.VAD.load()


# -------------------- Fill order function --------------------
logger = logging.getLogger("agent")

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
ORDER_FILE = os.path.join(BACKEND_DIR, "order_summary.json")

async def fill_order(session, order):
    # drink type
    if not order["drinkType"]:
        drink = await session.ask("Which drink would you like today?")
        order["drinkType"] = drink.strip()

    # size
    if not order["size"]:
        size = await session.ask("What size would you like?")
        order["size"] = size.strip()

    # milk
    if not order["milk"]:
        milk = await session.ask("Which type of milk would you like?")
        order["milk"] = milk.strip()

    # extras
    if not order["extras"]:
        extras = await session.ask("Do you want any extras, like whipped cream or syrup?")
        order["extras"] = [e.strip() for e in extras.split(",") if e.strip()]

    # name
    if not order["name"]:
        name = await session.ask("Can I have your name for the order?")
        order["name"] = name.strip()

    # Confirm order
    confirmation = (
        f"Thanks {order['name']}! Your {order['size']} {order['drinkType']} "
        f"with {order['milk']} and {', '.join(order['extras']) if order['extras'] else 'no extras'} "
        "will be ready soon!"
    )
    await session.say(confirmation)

    # -------------------- Save order --------------------
    orders_list = []
    try:
        if os.path.exists(ORDER_FILE):
            with open(ORDER_FILE, "r") as f:
                orders_list = json.load(f)
    except Exception:
        orders_list = []

    orders_list.append(order)

    try:
        with open(ORDER_FILE, "w") as f:
            json.dump(orders_list, f, indent=4)
        logger.info(f"Order saved to {ORDER_FILE}")
    except Exception as e:
        logger.error(f"Failed to save order: {e}")


import httpx

async def save_order_to_api(order):
    url = "http://localhost:3000/api/order-summary"  # use your domain if deployed
    async with httpx.AsyncClient() as client:
        resp = await client.post(url, json=order)
        if resp.status_code == 200:
            print("Order saved to API successfully!")
        else:
            print(f"Failed to save order: {resp.text}")

# -------------------- Entry point for LiveKit worker --------------------
async def entrypoint(ctx: JobContext):
    # Load VAD once per process
    ctx.proc.userdata["vad"] = silero.VAD.load()

    # -------------------- Create AgentSession --------------------
    session = AgentSession(
        stt=deepgram.STT(model="nova-3"),
        llm=google.LLM(model="gemini-2.5-flash"),
        tts=murf.TTS(
            voice="en-US-matthew",
            style="Conversation"
        ),
        turn_detection=MultilingualModel(),  # Safe inside entrypoint
        vad=ctx.proc.userdata["vad"],
        preemptive_generation=True,
    )

    # Start the agent session
    await session.start(
        agent=Assistant(),
        room=ctx.room,
        room_input_options=RoomInputOptions(
            noise_cancellation=noise_cancellation.BVC(),
        ),
    )

    # Connect to room
    await ctx.connect()

    # -------------------- Initialize empty order --------------------
    order = {
        "drinkType": "",
        "size": "",
        "milk": "",
        "extras": [],
        "name": ""
    }

    # Fill order interactively
    await fill_order(session, order)

    # Summarize order
    await session.say("Here is your order summary:")
    await session.say(str(order))  # Optional: speak JSON content


# -------------------- Run the worker --------------------
if __name__ == "__main__":
    cli.run_app(WorkerOptions(entrypoint_fnc=entrypoint, prewarm_fnc=prewarm))