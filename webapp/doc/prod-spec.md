# KIIS — Product Specification

## 1) Product in One Sentence
KIIS (Knot + IIS) is a personal investment intelligence system that helps the user discover opportunities, understand a portfolio, and preserve investment reasoning over time by turning market information, user-provided documents, and personal research into a reusable knowledge network.

## 2) Problem Statement
Investing research is costly because information is fragmented, context is lost over time, not every company deserves the same depth of attention, and significant effort is required both to decide what deserves investigation and to conduct that investigation.

Today, the user often has to:
- collect information from many places,
- decide what is worth deeper study,
- remember why past ideas seemed good or bad,
- connect events to companies and portfolio impact,
- and redo work that was already done before.

KIIS exists to reduce that operational cost and make the accumulated knowledge more useful over time.

## 3) What KIIS Is
KIIS is not just a chatbot, not just a dashboard, and not just a research tool.

It is a IIS (Intelligent Investment System), personal assistant for investing that combines:
- portfolio context,
- research and analysis,
- opportunity discovery,
- watch/alert behavior,
- memory of past reasoning,
- and a growing network of financial knowledge.

You can talk to it about your portfolio, companies, market events, and investment opportunities. It can help you analyze businesses, discover ideas worth investigating, monitor developments over time, and provide context for investment decisions.

## 4) What KIIS Is Not
KIIS is not:
- a brokerage,
- a trading bot,
- a generic chatbot,
- a social network,
- a Bloomberg clone,
- or a promise to beat the market.

It should help the user decide better, not claim to know the future.

## 5) Product Purpose
The product exists to reduce the operational cost of investment research and improve decision quality over time.

KIIS should help the user:
- decide what is worth deeper attention,
- understand what changed since the last review,
- connect events, companies, sectors, and portfolio impact,
- keep useful research from being lost,
- and revisit prior reasoning when it becomes relevant again.

## 6) The Product’s Real Value
KIIS becomes valuable because it makes the user’s knowledge compound.

It should not merely answer:
- “what is the price?”
- “what is the P/L?”
- “what happened?”

It should answer:
- “why does this matter?”
- “what changed?”
- “what should I look at next?”
- “what do we already know about this?”
- “what evidence supports this?”
- “what is the link between this event and my portfolio?”
- “what is worth deeper research, and what is not?”

## 7) Target User
The initial user is a investor who:
- studies companies,
- wants to improve fundamental analysis,
- wants to understand portfolio context,
- wants to reduce manual research effort,
- and wants a system that remembers previous reasoning.

## 8) Product Promise
KIIS should do for one investor what a team of analysts, assistants, and research tools would do in a structured environment:
- collect information,
- organize it,
- connect it,
- challenge it,
- and keep it available later.

It should feel like an assistant that is always available, never forgets the important parts, and becomes more useful as knowledge accumulates.

## 9) Product Principles
KIIS should:
- prioritize meaning over raw metrics,
- show what changed,
- reduce research cost,
- preserve useful context,
- support exploration and decision-making,
- remain under the user’s control,
- avoid pretending certainty where none exists,
- learn from explicit feedback,
- and become more useful with time.

## 10) Two Layers of the Product

### 10.1 What the user sees
The user sees a private environment for researching and monitoring investments and the market, with:
- a dashboard,
- portfolio context,
- company pages,
- research results,
- opportunity discovery,
- watch items,
- event timelines,
- thesis/history views,
- and a chat that can explain, query, and compare.

The dashboard should not feel like a brokerage clone. It should show meaning, not just raw numbers.

### 10.2 What the product is building underneath
Behind the visible interface, KIIS builds a compounding knowledge asset:
- companies,
- events,
- hypotheses,
- theses,
- analyses,
- sources,
- evidence,
- confidence-weighted connections,
- and user feedback.

This internal knowledge base is the strategic core of the product. It is not the public slogan. It is the engine.

## 11) Main tasks that the product should solve.
KIIS should help the user:

1. **Discover opportunities**
   - find companies, events, hypothesis, teses which deserve investigation;
   - reduce the cost of screening,
   - filter noise before deep research begins.

2. **Understand a company**
   - explain how the business works,
   - summarize key financial and qualitative signals,
   - identify major risks and drivers.

3. **Understand the portfolio**
   - Understand what the user owns,
   - identify concentration and exposure,
   - surface changes since the last check.

4. **Preserve reasoning**
   - remember why an idea looked good,
   - keep relevant evidence,
   - avoid redoing research from scratch.

5. **Track change over time**
   - Follow events, companies, etc.
   - detect thesis weakening or strengthening,
   - notice when the market or company narrative changes.

6. **Support decision-making**
   - help the user decide what deserves time and money,
   - give structured context before action,
   - improve confidence without pretending certainty.

## 12) The Core Flow of Knowledge
KIIS should treat research as a flow, not as isolated facts.

A useful flow is:

**information → evidence → insight → hypothesis → investigation → thesis → decision → monitoring → reused knowledge**

Not every step must become a permanent artifact.

The product should keep what is likely to matter again and avoid turning pure noise into permanent clutter.

## 13) Core Concept Model
The product should be built around a small set of durable concepts.

### 13.1 Company
A business being studied or monitored.

### 13.2 Portfolio
The user’s current holdings and capital exposure.

### 13.3 Event
A change in the world that may affect companies, sectors, portfolio, other events.

### 13.4 Analysis
A structured review done at a specific time.

### 13.5 Hypothesis
It is an initial assumption or explanation proposed to answer a question or phenomenon.

### 13.6 Thesis
It is a central proposition or idea that someone presents to be defended, based on arguments or evidence.

### 13.7 Connection
A relationship between entities, supported by evidence and confidence.

### 13.8 Insight
A useful piece of knowledge worth keeping for future reuse.

### 13.9 Source
A PDF, report, page, note, or other evidence item. **Note: Web page ingestion and formatting is outsourced to the ReWeb backend engine.**

### 13.10 Watch Item
Something the user or system decided is worth monitoring.

## 14) The Knowledge Network
KIIS is not only a set of pages. It is a connected knowledge network.

Examples of meaningful links:
- event ↔ event
- event ↔ company
- company ↔ company
- thesis ↔ company
- thesis ↔ event
- sector ↔ company
- source ↔ insight
- hypothesis ↔ evidence
- connection ↔ confidence
- portfolio ↔ company
- portfolio ↔ thesis

The important idea is not a rigid taxonomy. The important idea is that knowledge is connected and reusable, and that this knowledge is important.

## 15) Confidence and Evidence
KIIS should not present all discoveries as equally certain.

Discoveries should carry:
- evidence,
- explanation,
- Confidence Level (0%-100%),
- provenance,
- date or recency.

Connections should not be binary only.
A relationship may exist with:
- strong evidence,
- weak evidence,
- contradiction signals,
- or changing strength over time.

## 16) Hypotheses and Theses

The product should preserve useful intermediate work when it matters, but it should not force every failed idea into a permanent artifact.

The product’s rule should be:
- keep what may matter again,
- discard what is pure noise,
- retain what helps future decisions.

## 17) Discovery and Selective Depth
Not every company deserves the same amount of research.

KIIS should support a progressive workflow:
- first filter,
- then deeper review for promising items,
- then full analysis only where justified.

This matters because research has a real cost:
- time,
- attention,
- energy,
- compute,
- and search effort.

One of the product’s jobs is to reduce unnecessary deep work.

## 18) Public product features
The product should be able to expose, at minimum:

- **Dashboard**
  - overview of portfolio, opportunities, alerts, recent changes.

- **Portfolio View**
  - current holdings, exposure, review status, key changes.

- **Company View**
  - business summary, analysis history, linked events, thesis context, confidence signals.

- **Opportunity View**
  - companies or themes that deserve deeper investigation.

- **Thesis View**
  - the user’s current reasoning, evidence, risks, and updates over time.

- **Event View**
  - relevant events and their links to companies, sectors, and portfolio impact.

- **Chat**
  - question answering, exploration, comparison, and analysis on demand.
  - **Context window indicator**: circular progress ring showing how much of the model's context window is consumed, with token counts and cost breakdown (input, output, reasoning, cache) displayed on hover. Only visible when the provider has model metadata and the conversation has token usage data.
  - **Reasoning display**: collapsible "Thinking" section that auto-opens while the model reasons and auto-collapses after completion, showing duration ("Thought for X seconds"). Supports rich markdown rendering including code, math, and diagrams.
  - **Tool call visualization**: inline render of tool invocations with status indicators (streaming, completed, error, denied, approval-pending). JSON inputs/outputs are syntax-highlighted. Multi-step tool calls are separated by step dividers.
  - **Message branching**: ability to navigate between alternate AI responses for the same prompt (previous/next with "1 of N" indicator).
  - **File attachments**: attach files to messages via file picker, drag-and-drop, or clipboard image paste. Supports validation (max files, max size, MIME types) and multiple display modes (grid, inline, list).
  - **Screenshot capture**: capture screen content via browser screen sharing and attach as a PNG file to the prompt.
  - **Conversation export**: download the full conversation as a Markdown file.
  - **Suggested prompts**: predefined starter questions shown when a conversation is empty to help users get started.

## 19) Public Product vs Internal Asset
If KIIS becomes public, the marketed message should remain simple.

### Public-facing message
“KIIS is a personal assistant for investment research and portfolio context.”

### Internal reality
The real strategic asset is the knowledge base:
- the accumulated research graph,
- the connections between entities,
- the confidence-weighted relationships,
- the historical reasoning,
- and the user-specific decision memory.

This internal asset is like the hidden engine behind a product. It should not be sold as a slogan; it should power the experience.

## 20) What Should Persist
The system should keep more than just final answers.

It should be able to retain:
- raw evidence,
- extracted facts,
- durable insights,
- useful hypotheses,
- thesis history,
- and connection history where relevant.

But it should avoid storing pure noise forever.

A useful rule is:
- keep what supports future decisions,
- keep what can be reused,
- discard what is neither reusable nor informative.

## 21) Success Criteria
KIIS succeeds if it:
- saves time during research,
- helps the user identify what deserves deeper study,
- keeps important reasoning available later,
- makes portfolio context easier to understand,
- surfaces relevant events and risks,
- and accumulates knowledge that improves future decisions.
