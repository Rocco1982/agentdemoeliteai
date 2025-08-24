const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const OpenAI = require("openai");
require("dotenv").config();

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(bodyParser.json());

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const ASSISTANT_ID = process.env.ASSISTANT_ID;

let threadId = null;

// ✅ Root route (so you see something at /)
app.get("/", (req, res) => {
  res.send("✅ Assistant backend is running. Use POST /chat to talk to the AI.");
});

// POST /chat → send message to Assistant
app.post("/chat", async (req, res) => {
  try {
    const { message } = req.body;
    if (!message) return res.status(400).json({ error: "Missing message" });

    // Create a new thread if needed
    if (!threadId) {
      const thread = await client.beta.threads.create();
      threadId = thread.id;
      console.log("🧵 New thread:", threadId);
    }

    // Add user message
    await client.beta.threads.messages.create(threadId, {
      role: "user",
      content: message,
    });

    // Run Assistant
    const run = await client.beta.threads.runs.create(threadId, {
      assistant_id: ASSISTANT_ID,
    });

    // Poll until Assistant finishes
    let runStatus = await client.beta.threads.runs.retrieve(threadId, run.id);
    while (runStatus.status !== "completed") {
      await new Promise((r) => setTimeout(r, 800));
      runStatus = await client.beta.threads.runs.retrieve(threadId, run.id);
    }

    // Get the Assistant's reply
    const list = await client.beta.threads.messages.list(threadId);
    const reply = list.data[0].content[0].text.value;

    res.json({ reply, threadId });
  } catch (err) {
    console.error("❌ Error:", err.message);
    res.status(500).json({ error: "Assistant error" });
  }
});

// POST /reset → reset thread
app.post("/reset", (_req, res) => {
  threadId = null;
  console.log("🔄 Thread reset");
  res.json({ success: true });
});

// Start server
app.listen(port, () => {
  console.log(`✅ Server running on http://localhost:${port}`);
});
