# Sample Queries

## Order Status

- "Where is my order ORD-102?"
- "What's the status of ORD-104?"

## Cancellation

- "I want to cancel my order ORD-102." → allowed (status: processing)
- "Cancel my order ORD-104." → not allowed (status: shipped)
- "Cancel order ORD-105." → not allowed (already cancelled)

## Refund

- "I want a refund for ORD-103." → refund request created (delivered, within window)
- "Refund my order ORD-102." → action decider will check status

## Return

- "I'd like to return my order ORD-101." → return request created (delivered)

## Damaged / Wrong Item

- "My order ORD-101 arrived damaged." → support ticket created
- "I received the wrong item in order ORD-103." → support ticket created

## Address Change

- "Change my delivery address for ORD-102." → allowed (processing)
- "Update address for ORD-104." → not allowed (shipped)

## Invoice

- "I need my invoice for ORD-104." → invoice resent

## Missing Order ID

- "I want to cancel my order." → ask customer for order ID

## Order Not Found

- "Where is order ORD-999?" → order not found, ask to confirm
