# Order Support Agent System

A full-stack agentic AI customer support system for handling order-related queries.

## Tech Stack

- **Frontend:** React + Vite
- **Backend:** Node.js + Express
- **Agent Framework:** LangGraph + LangChain
- **LLM Providers:** OpenAI and Anthropic
- **Validation:** Zod

## Quick Start

### Backend

```bash
cd backend
cp .env.example .env
# Add your API keys to .env
npm install
npm run dev
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

## Example Queries

- Where is my order ORD-102?
- I want to cancel my order ORD-102.
- I want a refund for my order ORD-103.
- My order arrived damaged.
- Change my delivery address.
- I need my invoice.

## Project Structure

See `docs/` for detailed documentation on agents, tools, and flow.
