# Aircall dashboard: product and business case study

Prepared on **29 October 2026**, using the existing Aircall session in Brave through the ChatGPT browser extension.

Starting point: [Company → Plan](https://dashboard.aircall.io/account/plan). The study covers the dashboard’s main navigation families and reachable configuration previews, with particular depth on the plan page, AI agents, coaching and analytics.

## Read this first

**The central product idea:** Aircall brings customer communications, operational administration, conversation intelligence and automation into one connected system. The dashboard is where administrators configure that system and managers monitor it. Aircall Workspace is where human agents handle customer conversations.

**The commercial idea:** land through business telephony, expand through more users and numbers, then sell better routing, reporting, coaching and automated handling. Integrations make the product useful inside an existing business workflow and can make it harder to replace.

**The strongest interview thesis:** the main design challenge is helping a business reach its first successful, connected customer interaction across several dependent settings. A feature can be included commercially but still require a license assignment, number configuration, transcription and a connected integration before it produces value.

### Evidence and limits

- **Observed:** inspected in the logged-in dashboard. This includes page text, controls, empty states, configuration previews and screenshots.
- **Documented:** confirmed in Aircall’s official public documentation; identified explicitly when the account could not expose the flow.
- **Analysis / proposal:** interpretation, product judgment or a suggested experiment. These are not claims about Aircall’s internal results or roadmap.

The session showed a trial with **7 days remaining** and **100 remaining minutes**, including AI Voice Agents. Billing country was Spain. There was one human user with Admin and Owner access, no phone numbers, no teams, no connected marketplace apps and one existing inactive inbound AI voice agent. The plan builder’s three-license default was an estimate, **not evidence of three purchased licenses**.

The saved research contains 128 snapshots across 70 distinct URL paths, including redirects, loading states and editor subpages. This does not mean 70 populated, independently tested workflows. No purchase, phone number, user, campaign, integration or API credential was created; no business configuration was saved or published. The original Spain / annual / three-license / one-number plan view was restored.

The full calling experience, populated recordings, actual delivery, live routing, billing settlement and paid-only screens could not be tested from this empty trial. Where relevant, the study fills these gaps with official documentation rather than presenting them as firsthand tests.

## 1. Product map

| Navigation family   | Pages or functions found                                                                                                   | Main job                                          |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Get started         | Workspace launch, downloads, introductory tasks, resources                                                                 | Move a new customer toward operational use        |
| Numbers             | Numbers, Porting requests, A2P registration (US), Branded calling, Number reputation                                       | Provision and maintain the communication identity |
| AI Agents           | AI Voice Agents; AI Messaging Agents                                                                                       | Automate customer interactions                    |
| Users and teams     | Users; Teams                                                                                                               | Assign people, access and routing responsibility  |
| Conversation Center | Recordings, voicemail and transcription destination                                                                        | Review what happened in conversations             |
| AI Assist Pro       | Overview, Ask AI Assist, Scorecards, Trackers, Playbooks, Live prompts, Custom summaries, Contact insights, Predicted CSAT | Help, evaluate and coach human agents             |
| AI Settings         | Company context, Glossary, Knowledge library                                                                               | Maintain shared inputs for AI features            |
| Live Monitoring Pro | Calls, Users, premium Numbers view; KPIs and user status                                                                   | Manage the operation while it is running          |
| Call history        | Detailed records, filters, column selection, export                                                                        | Investigate individual calls                      |
| Analytics           | Overview, AI Agents, User activity, Inbound, Unanswered calls, Outbound, Numbers performance, Network diagnostics          | Understand trends and performance                 |
| Outbound campaigns  | All campaigns; Outcomes                                                                                                    | Coordinate outreach and qualify results           |
| Call settings       | Special dates, Tags, Blocked numbers, Data privacy                                                                         | Set shared rules and controls                     |
| Integrations        | Apps, Webhooks, API keys                                                                                                   | Connect Aircall to business systems               |
| Personal profile    | Edit profile, Refer a friend, Sign in to another account, Logout                                                           | Manage the individual session                     |
| Company account     | Plan, Billing, Company, Security                                                                                           | Manage commercial and company settings            |
| Help & feedback     | Knowledge base, Learning Lab, Contact Support, feedback; contextual Ask Aircall                                            | Resolve questions within the product              |

The sidebar combines resource management, human work, AI work, reporting and commercialization. Expandable groups reveal secondary links in a flyout. It can collapse to give the content area more room. Blue dots and New/Beta labels draw attention to newer capabilities; trial labels keep commercial status visible.

## 2. Users, buyers and responsibilities

### Observed role model

The user creation form explains three base roles. **Owner is an additional permission**, compatible with each base role.

| Role             | What the form says it is for                                                 | Product implication                                          |
| ---------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Agent            | Handle calls and conversations in Aircall Workspace                          | The daily operator works in a separate operational surface   |
| Supervisor       | Agent access plus team calls, reporting and basic call settings in Dashboard | Team leads need visibility and coaching tools                |
| Admin            | Supervisor access plus system settings, users and numbers                    | IT/operations configures the system                          |
| Owner permission | Subscription, billing, security and Owner users                              | The economic buyer and administrator may be different people |

The form also exposed a disabled option for assigning specific teams to a Supervisor. Its presence is evidence of an available interface concept, not proof that this trial can use it.

### Inferred buying group

- **Support leader:** wants fewer missed calls, faster responses and consistent quality.
- **Sales leader:** wants more useful conversations, consistent qualification and less administrative work.
- **RevOps / operations:** wants trustworthy CRM records, comparable metrics and configurable workflows.
- **IT / administrator:** wants reliable provisioning, manageable access and diagnosable call quality.
- **Owner / finance:** wants predictable commitments, clear usage costs and control of expansion.
- **Human agent:** wants enough context to resolve the interaction without unnecessary switching between tools.
- **Customer calling the business:** wants a useful answer, little repetition and a reliable path to a human.

These are product-analysis personas inferred from the workflows, not research findings from interviews with Aircall customers.

## 3. Deep dive: the Plan page

### Builder inputs and behavior

[Observed Plan page](https://dashboard.aircall.io/account/plan)

The trial page is a **plan builder**, rather than an existing paid subscription ledger. It exposes:

1. Billing country, with Spain selected.
2. Annual or monthly subscription cycle.
3. Number of licenses, initially three.
4. Number of numbers, initially one.
5. Parallel Essentials and Professional estimates.
6. A separate subscription button for each tier.
7. Feature lists and qualifying footnotes.

The decrement controls were disabled at three licenses and one number. Changing to monthly billing changed both plan prices. Increasing the number count from one to two added €6/month to both monthly estimates. I then restored the original configuration.

### Exact pricing observed for Spain

| Item                                              |           Essentials |          Professional |
| ------------------------------------------------- | -------------------: | --------------------: |
| Annual billing: monthly equivalent per user       |                  €30 |                   €50 |
| Annual billing: three users, one included number  | €90/month equivalent | €150/month equivalent |
| Monthly billing: price per user                   |                  €40 |                   €70 |
| Monthly billing: three users, one included number |           €120/month |            €210/month |
| Monthly billing: three users, two numbers         |           €126/month |            €216/month |
| Derived annual base charge for three users        |               €1,080 |                €1,800 |
| Derived saving versus 12 monthly payments         |            €360/year |             €720/year |

The Essentials annual total and €360 saving were also explicitly confirmed in checkout. The Professional annual total and saving above are arithmetic from the observed prices, not a completed Professional checkout.

The annual selector advertises savings of up to 29%. This is consistent with approximately 28.6% for Professional (€50 versus €70); Essentials saves 25% (€30 versus €40). The displayed monthly equivalent must not be confused with monthly collection under an annual subscription.

### Essentials feature inventory, as presented

- Core communications with a built-in AI voice agent.
- 50 free AI Voice Agent minutes per account per month.
- 100 additional AI Voice Agent minutes at signup.
- 250+ integrations and API access.
- Unlimited inbound calls, excluding toll-free.
- 1,000 domestic outbound minutes per user per month.
- Send/receive SMS and MMS, subject to the footnote.
- Softphone for desktop, Android and iOS.
- One included phone number in the displayed estimate.

### Professional additions, as presented

- A Most popular badge and a green subscription action.
- The same included AI Voice Agent minutes.
- AI Assist features included at no additional cost, described as ongoing.
- Salesforce CTI integration.
- Mandatory call tagging.
- Advanced analytics and live monitoring.
- Smart routing.
- Manual and automated queue callback.
- Power Dialer and Voicemail Drop.

**Important distinction:** Professional includes AI Assist. That does not mean every AI Assist Pro capability is included. The dashboard separately promotes an AI Assist Pro trial.

### Footnotes that materially affect the offer

- The displayed price is an estimate; additional users and numbers created in Dashboard incur additional charges.
- Domestic minutes refer to calls within one of the listed markets: France, UK, Germany, Spain, Italy, Belgium, Netherlands, Ireland, Portugal, Singapore, Australia or New Zealand. This is not an unlimited worldwide calling claim.
- The messaging footnote lists US, Canada, UK, Germany and France. It separately says MMS is unavailable in Australia.
- The footnote describes unlimited free inbound SMS and an outbound allowance of 4,000 messages per user/month, with terms and international bundles referenced.

The page was configured for Spain while its messaging footnote listed other countries. Therefore, the generic messaging checkmark is insufficient evidence that a Spanish number supports those capabilities. This is a strong case for country-aware feature explanations.

### Subscription flow preview

Selecting Essentials opened a five-step checkout at **Step 2: Company information**. The preview requested billing country, address, city, ZIP code, VAT number and invoice recipients. It offered Previous and Next.

The order summary showed:

- Essentials, annual subscription.
- Three annual licenses at €30 × 3 × 12.
- €1,080 total, taxes excluded.
- One included number.
- €360 annual saving.
- Start date: 29 October 2026.
- Annual renewal: 29 October 2027.
- Usage-related extras billed monthly.

I inspected this step and cancelled. Later payment, review and acceptance steps were not inspected. It would be inaccurate to describe their exact fields or completion behavior.

### Business interpretation

This page supports self-service conversion while keeping a sales-assisted path through Talk to an expert. Three-seat minimums establish a starting commitment. Annual savings trade a lower monthly equivalent for a larger upfront payment. Professional packages operational maturity—routing, supervision, structured tagging and sales throughput—as a reason to upgrade.

## 4. Company administration

### Billing

[Observed Billing tab](https://dashboard.aircall.io/account/billing)

- Invoice table with name, date, type, amount, status, invoice and usage-report columns.
- Empty state when no invoices exist.
- Invoice email recipients and an add-recipient action.
- Payment-method section, with no method configured in this trial.
- Credit-card setup action.
- A direct-debit route for customers working with Sales.
- Billing country, address, city, ZIP and VAT number.
- Undo and Save changes controls.

This separates the subscription offer from payment administration and invoice evidence. Invoice status and usage reports are especially relevant to reconciling fixed subscription costs with variable usage.

### Company

[Observed Company tab](https://dashboard.aircall.io/account/general)

- Company logo upload, including drag-and-drop.
- Company name.
- Website.

This is lightweight organizational identity management. It is separate from the richer Company Context used by AI features.

### Security

[Observed Security tab](https://dashboard.aircall.io/account/security)

- Email/password sign-in with an email verification code when unusual activity is detected, labeled 2-step verification.
- Google sign-in as an alternative.
- Manage trusted users, disabled in the inspected state.
- Undo and Save changes.
- Feedback Data Access: permission for Aircall to use customer data to troubleshoot reported feedback.
- AI Performance Monitoring: access for troubleshooting flags raised by AI performance monitoring.

The last two controls were enabled in the inspected account. They concern Aircall’s access to customer data; they are conceptually different from end-user authentication or transcript redaction. The interface description does not establish an always-on authenticator-app or SMS challenge at every login.

### Documented paid-account differences

Official documentation describes a paid Plan overview with billing frequency, next billing date, contract renewal, included versus additional users/numbers/teams, charges, bundles and add-ons. It also explains that annual accounts can still receive monthly bills for extras, and that unused committed licenses do not necessarily reduce the contracted amount. These are documented paid-account behaviors, not screens available in this trial. [Subscription and plan documentation](https://support.aircall.io/en-gb/articles/19549366516253), [Unexpected charges](https://support.aircall.io/en-gb/articles/19915090631965).

## 5. Numbers and routing

### Observed number creation

[Numbers](https://dashboard.aircall.io/numbers) was empty. Its primary action invited creation of the first number and assignment of teams/users.

The creation preview had two steps:

1. **Location and type:** country; then number type; then prefix when a local number requires it.
2. **Naming and recap:** name the number, review location/type/prefix, return to the previous step or buy the number.

For Spain, the type selector offered Commercial number, Local, Mobile, National and Toll free. The local prefix list included many city/area combinations; Madrid (91) was used only to preview the next screen. No number was bought. Showing a type in the selector is not proof of inventory availability, approval or messaging support.

The wizard supplied help on international format, number types and a support route. This is a guided provisioning flow around a resource that can have regional and regulatory constraints.

### Other number tools

| Tool                  | Observed state                                                          | Business purpose                                             |
| --------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------ |
| Porting requests      | Subscribe label; link led toward the plan                               | Preserve an existing customer-facing number during migration |
| A2P registration (US) | Navigation entry; the attempted route returned to Numbers in this trial | Manage carrier registration for relevant business messaging  |
| Branded calling       | Paid-plan upgrade screen                                                | Show company identity on outbound calls; improve recognition |
| Number reputation     | Paid-plan upgrade screen                                                | Monitor carrier spam labeling and protect answer rates       |

The branded-calling and reputation screens explicitly explained their value and provided Upgrade and Learn more actions. Their actual management interfaces were not available.

### Documented number configuration, not firsthand tested

Number detail pages connect call distribution, settings, integrations and assigned people. A separate call/data-access association can allow users to make calls and view activity without receiving that number’s inbound calls. [Number integrations and assignments](https://support.aircall.io/en-gb/articles/10375395218589).

Official number settings include hold music, waiting behavior for unavailable agents, priority lines, callbacks, mandatory tagging, inbound/outbound recording, transcription and number-level Live Assist configuration. Busy agents and unavailable agents have distinct routing settings. Recording behavior during transfers is separately configurable. [Number settings](https://support.aircall.io/en-gb/articles/15408999221917).

The documented call-flow library includes routing to users/teams, redirection, keypad IVR, date and time rules, audio, waiting experiences, voicemail, input IVR and API-based smart routing. [Call-flow widgets](https://support.aircall.io/en-gb/sections/29751421444509).

**Analysis:** the phone number is a major configuration hub: identity, routing, access, messaging capability, AI activation and reporting all connect to it. This explains why the absence of a number prevents many other features from becoming useful.

## 6. AI Voice Agents

[Observed agent list](https://dashboard.aircall.io/ai-voice-agent)

### Discovery and management

- Search existing agents.
- List columns: name, inbound/outbound type, description, status and calls over seven days.
- Period usage indicator.
- Build-an-agent action.
- Template library.
- Beta prompt-led drafting, promoted as using transcripts to produce an initial agent.
- An existing inactive inbound agent with zero calls was available for inspection.

The prompt-led drafting feature was not executed, and no new agent was created.

### Template library

The library offered three inbound templates:

| Template       | Intended job                              | Observed dependency                                             |
| -------------- | ----------------------------------------- | --------------------------------------------------------------- |
| FAQ deflector  | Answer product/company questions          | No external integration prerequisite shown in the template card |
| Lead qualifier | Qualify callers and log their information | HubSpot integration required                                    |
| Order support  | Handle order status, tracking and returns | Shopify integration required                                    |

There was an agent-language selector and sample-call controls. FAQ deflector carried a badge claiming a 92% average resolution rate. No methodology or account-level evidence for that marketing claim was shown in the inspected dialog; it should not be repeated as a verified result.

### Configuration inventory

| Editor area         | Observed controls and details                                                        | Why it matters                                                |
| ------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| Profile             | Name, optional description, language, selected voice, sample playback, voice library | Establish identity and speaking style                         |
| Advanced audio      | Filler phrases; optional background noise                                            | Tune perceived conversational behavior                        |
| Call script         | Greeting, conversation guidelines, farewell                                          | Set opening, ongoing behavior and ending                      |
| AI actions          | Add actions supplied by connected apps                                               | Let the agent retrieve or change operational information      |
| Knowledge sources   | Reusable sources, capacity indicator, company identity/context                       | Ground responses in business information                      |
| Intake questions    | Questions and conditional follow-up paths                                            | Collect structured caller information                         |
| Call transfer rules | Allow transfer when requested or when frustration is detected                        | Provide a path to a human                                     |
| Memory              | Same-call handoff context; generated greeting from that context                      | Avoid restarting a conversation during agent-to-agent handoff |
| Simulations         | Scenarios, success criteria, run history, manual or AI scenario creation             | Evaluate behavior before deployment                           |
| Connect number      | Place the agent into a number’s Smartflows call flow                                 | Turn a configured agent into a reachable service              |
| Performance         | Resolution, transfer, goal completion, time and recommendations                      | Evaluate deployed outcomes and improve configuration          |

### Voice details

The inspected agent used Spanish and a European Spanish voice. The loaded library showed **12 Spanish voices**, with European and Latin American accents. It provided search by name, language/accent filters, playback and an explicit Insert voice action. No new voice was inserted or sample call initiated.

Filler phrases were enabled; background noise was disabled. These are observed settings of this agent, not a claim about every account’s defaults.

### Knowledge and actions

The agent had no sources. The interface displayed a capacity of **300,000 characters**. New knowledge could be plain text or a website with up to two subpage levels; an existing source could be linked; third-party knowledge sources could come through integrations.

The source dialog warned that changes affect live calls, including calls already in progress. This differs from the editor’s general Save/Publish model and is worth discussing as a consistency and operational-control question.

The built-in Aircall Platform action catalog included **Send SMS**. Its description distinguished an asynchronously queued request from confirmed delivery, with delivery events reported separately. It supported text rather than MMS in the described version and referenced line-level rate limits. The action was only inspected, never added or executed.

Intake responses are described as being available in Workspace and connected call-logging integrations. Memory explicitly concerned context **within the same call**; the screen did not establish long-term memory across unrelated calls.

### Testing, deployment and monitoring

Simulations let an administrator define a customer situation and success criteria. The empty state explained repeatable scenario runs. Separate Run history and Create with AI controls were present.

Deployment directs the administrator to choose a number and add the agent inside Smartflows. Save and Publish changes were separate actions and disabled while no edits were pending.

Performance exposed:

- Autonomous resolution rate.
- Call transfer rate.
- Goal completion rate, calculated independently across calls.
- Estimated time saved.
- Average call duration.
- Knowledge-gap and configuration-gap recommendations.
- A seven-day view and refresh.

All call-derived values were zero for this inactive agent. Zero calls provide no evidence of model quality or business impact.

## 7. AI Messaging Agents

[Observed Messaging Agents](https://dashboard.aircall.io/messaging/ai-agents)

- Empty-state introduction and creation actions.
- Positioning around handling common questions/requests around the clock.
- First 100 conversations included.
- Explicit notice that standard channel costs still apply.
- Terms link before creation.

Creation was not started beyond the introduction. Channel setup, actions, agent behavior and billing after the included conversations were not firsthand tested. The interface makes **conversations** a different unit of value from voice-agent minutes or human seats.

## 8. Users and teams

[Users](https://dashboard.aircall.io/users), [Teams](https://dashboard.aircall.io/teams)

### Users

- Search by user.
- Filters for team, role and advanced permissions; reset.
- Name and role sorting.
- Availability status.
- Base role, assigned add-ons and Owner permission in the table.
- Row actions and add-on edit controls.
- Single-user and multi-user creation choices.
- More actions: Manage licenses, Plan page, Download CSV.
- A user-migration report download control.

The single-user form requests first name, last name and email, then role and Owner permission. It says an invitation email will be sent and warns that users/numbers are charged according to the subscription. I did not enter recipient data or send an invitation.

### Teams

- Create team.
- CSV export.
- Empty-state explanation that teams distribute calls.

The operational value is grouping people for routing and management. The commercial role is distinct: a team is not the same entity as a paid user license, number or add-on assignment.

## 9. Conversation Center

[Observed Conversation Center](https://dashboard.aircall.io/conversations)

The settled state had no conversations and instructed the administrator to enable recordings/transcriptions in number settings. It linked back to Numbers.

During initial rendering, a transcript-search control, filter entry point and table schema were exposed: user, number, contact, duration, date/time, transcript, mood and CSAT. These did not remain usable in the empty settled state, so they were not tested against calls.

**Analysis:** this is a conversation-review surface, separate from Call History’s operational records. A manager may use it to understand what was said and why a call went well or badly; Call History helps trace the event itself. The distinction is useful, but users need clear signposting when choosing where to investigate.

## 10. AI Assist and AI Assist Pro

### Overview and activation dependencies

[Observed AI Assist overview](https://dashboard.aircall.io/ai-assist/home)

The overview said AI Assist Pro was not yet active for the account’s calls. A required setup sequence showed:

1. Set company context — to do.
2. Assign licenses — done.
3. Set up numbers — to do.

Active users and active numbers were both zero. Management shortcuts linked to licenses and numbers. Feature cards promoted call scoring, playbooks, live prompts, custom summaries and smart tagging.

This is direct evidence that **being in a trial and having licenses assigned does not mean the feature is producing value**.

### Feature inventory

| Feature                   | Observed experience                                                                                                  | Main user value                                                             |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Ask AI Assist, Beta       | Natural-language question box, example queries on topics, voicemail and missed calls; accuracy and beta-terms notice | Ask questions about business call data without manually assembling a report |
| Call scoring / Scorecards | Scorecards, Automation rules and Settings tabs; Create scorecard and Create automation                               | Establish and apply a repeatable quality standard                           |
| Trackers                  | Create tracker; track important words, phrases/topics over time                                                      | Identify recurring issues, objections and trends                            |
| Playbooks                 | Searchable, language-filtered library; 28 predefined items; number assignment and adherence analytics                | Guide a consistent conversation process                                     |
| Live Prompts              | Objection, Competitor, FAQ and Other types; knowledge-base tab                                                       | Surface relevant help during a call                                         |
| Custom Summaries          | Templates with insights, language, number assignment and update metadata                                             | Extract business-specific information after a conversation                  |
| Contact Insights          | Analyze past calls/messages to present pre-call context                                                              | Reduce preparation and repeated discovery                                   |
| Predicted CSAT            | Company-level generation switch and per-number override explanation                                                  | Estimate support/success conversation outcomes                              |

### Scorecards

The empty state offered Sales, Support Quality, Soft Skills and a blank starting point. The creation dialog requested name, description and language, and distinguished the scoring-output language from the language used to write scorecard content. It offered continuation to an editor, which was not entered because that could create a new resource.

Automation was a separate tab/action. The page was reached, but a settled automation-rule form was not inspected. Settings exposed a control to let agents see their own evaluations in Workspace; it was enabled in this account.

### Playbooks

The library contained BANT, MEDDIC, SPICED and PACTT variants across seven languages. The table showed topics, language, adherence, assigned numbers and last update. It included custom-playbook creation, Assign to numbers and View analytics.

These are **process-adherence tools**, not proof that an agent resolved a customer’s problem. A good interview answer distinguishes following the prescribed process from achieving the desired customer outcome.

### Live Prompt form

A preview of the FAQ prompt exposed:

- Name, with a 70-character limit.
- Language.
- Example phrase as a semantic trigger: similar meaning can match.
- Optional exact keywords that always trigger the prompt.
- Speaker scope: Contact, Agent or Both.
- Suggested agent response, visible only to the agent, with a 400-character limit.
- Optional link.
- Number assignment; only numbers with live transcription appear.

This combines semantic recognition with deterministic keyword triggers and controls who must say the phrase. Its value depends on relevant suggestions arriving with little interruption during a real call; that timing and accuracy were not tested here.

### Contact Insights and access

The feature was off. The page explained that licensed users generate insights from transcribed calls/messages and that generated insights can be viewed by agents with access to the contact’s conversations.

A visible warning states that the resulting global view of a contact’s conversations may conflict with the narrower rule of agents seeing only their own conversations. This is a concrete access-design tradeoff, not a theoretical privacy concern invented for the study.

### Predicted CSAT, mood and process scoring are different

Predicted CSAT was enabled at the company level. The UI recommended support and success numbers, allowed number-level overrides and recommended Mood for sales numbers.

Official documentation says the score is 0–100 and derives from transcript/call data rather than vocal audio. Resolution, sentiment, effort, empathy, knowledge and closing behavior contribute. The documentation identifies eligibility limits and encourages treating scores as directional; it distinguishes customer-experience prediction from emotional sentiment and process adherence. [Predicted CSAT documentation](https://support.aircall.io/en-gb/articles/37403803901981).

### Licensing nuance, documented

Aircall documents Standard versus Pro licenses, with Pro required for real-time/advanced functions such as live transcription and playbooks. Generation, configuration and viewing can have different requirements; individual insight viewing is not the same entitlement as advanced search or configuration. [AI Assist license requirements](https://support.aircall.io/en-gb/articles/28733985356317).

### Tracker detail, documented

Trackers support include and exclude keywords, scoped filters and a preview of matching recent calls. Matching is exact for the supplied keywords, rather than automatic translation. Documentation describes a seven-day initial backfill and says subsequent definition edits do not rewrite all historical matches. This is distinct from Live Prompts’ semantic trigger. [Trackers documentation](https://support.aircall.io/en-gb/articles/20736708551965).

## 11. Shared AI configuration

| Page              | Observed capabilities                                                            | Product role                                                    |
| ----------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Company Context   | Enable switch, auto-generation from website, manual-entry alternative, Undo/Save | Give AI the company’s vocabulary, products and business setting |
| Glossary          | Add term, search, category/language filters                                      | Improve transcription of specialized vocabulary                 |
| Knowledge library | Add source; name, status, type, item count, usage and timestamps                 | Reuse and manage information consumed by AI features            |

The Company Context first-run panel offered website-based generation and manual setup, without requiring an administrator to invent a prompt from scratch. No website was submitted.

**Analysis:** glossary, company context and knowledge sources solve related but different problems: recognition of words, interpretation of the business, and factual grounding. Combining their navigation too aggressively could hide those differences; showing how they contribute to the same outcome could reduce setup confusion.

## 12. Live Monitoring Pro

[Observed Live Monitoring](https://dashboard.aircall.io/live_monitoring/calls)

### Controls

- Date/time scope, with the current day visible.
- Number, user and team filters.
- Save filter, Restore, refresh.
- Show KPIs.
- Parameters, full-screen mode and help.
- Calls / Users / premium Numbers view.
- Call-status and campaign filters.
- User-status side panel.

### KPIs

SLA, total calls, outbound calls, inbound calls, answered calls, unanswered calls and percentage, average time to answer, longest waiting time, available users and calls waiting.

### Call table

User, number, customer, status and start time, with sort controls. The account had zero calls. The empty state suggested changing filters.

### User-status panel

Available, Ringing, In call, After call work, Not available and Offline. The session showed one offline user and elapsed status time. These operational states help explain whether a queue problem is demand, staffing, availability or an ongoing call.

### Parameter semantics

The parameter panel offered all users versus an inbound-focused view. It also distinguished **calls associated with users who belong to a team** from **calls routed to that team**. The latter was labeled Analytics+.

Those are different populations. A person can belong to a team but handle calls that were routed elsewhere. A convincing analysis must specify which population a reported metric describes.

## 13. Call History

[Observed Call History](https://dashboard.aircall.io/call_history)

### Search, filters and customization

- Search by call ID.
- Saved presets and Save filter.
- Date ranges and timezone; Europe/Madrid was selected.
- Apply, Reset and refresh with an update indication.
- Export; disabled when no results were available.
- Column visibility control.
- Team-population choice.

The detailed filter panel included users, teams, campaigns, numbers, IVR branches, customer numbers, tags and AI Voice Agents. Date shortcuts ranged from Today/Yesterday through current/previous week and month. It stated a **maximum time range of six months**. This is a query-window statement, not by itself proof of the entire account’s retention period.

Call-type categories included answered/unanswered inbound, fully AI-handled inbound, connected/unconnected outbound, AI outbound variants, voicemail and calls involving an AI Voice Agent.

### Complete table-field inventory observed

Call Type; User; Number; Customer; Started at; In call time; Recording; Notes; Tags; Call Quality; Disconnected by; From; To; Callback details; Callback failure; Callback pending time; Campaign; Entry number; AI Voice Agent Transfer Branch; Call UUID; Call ID.

**Analysis:** the combination of identifiers, routing context, quality and callback fields makes this useful for operations and troubleshooting. Recording/notes/tags connect an event record back to the human conversation.

## 14. Historical analytics

Most reports exposed date scope, timezone, filters, Apply/Reset and refresh. Many also showed daily aggregation, presets, export or save-filter actions. Data-dependent charts were empty in this account; the analysis concerns available structure and metric definitions rather than measured performance.

| Report                               | Features and metrics observed                                                                                                              | Typical decision                                     |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| Overview → General Performance       | Total/inbound/outbound calls, average talk time, period comparison, volume evolution, tags, untagged percentage, calls by last participant | Is activity changing and is the data categorized?    |
| Overview → Inbound                   | Service level, waiting time, inbound in-call time, AI handling, missed-call reasons                                                        | Are customers reaching an answer?                    |
| Overview → Outbound                  | Call volume, connected rate, talk time, evolution                                                                                          | Are attempts resulting in connections?               |
| Overview → Messages                  | SMS/MMS/WhatsApp volume, SMS segments, AI-generated messages, WhatsApp template country/type usage                                         | What drives messaging activity and costs?            |
| AI Agents                            | Inbound/outbound/messages tabs; AI participation, time with AI, full handling and missed-call measures                                     | How much work is actually handled by AI?             |
| User activity                        | Answered inbound, connected outbound threshold, call volumes, average/total in-call times by user                                          | How is work distributed across people?               |
| Inbound → Performance                | Answered/unanswered counts and rates, time to answer, SLA threshold/exclusions, AI-specific outcomes, trends                               | Where is service performance degrading?              |
| Inbound → Deep Dive                  | Final number, IVR branch and AI transfer-branch breakdowns                                                                                 | Which route or topic is creating the bottleneck?     |
| Unanswered Calls                     | Unanswered totals/rates, reason distribution, trends, AI fully handled as a distinct outcome                                               | Why are customers not reaching humans?               |
| Outbound → Performance               | Attempts, connections above a chosen duration, connected percentage, talk time and trends                                                  | Is outbound activity producing useful conversations? |
| Outbound → Breakdown and Campaigns   | Activity by line; campaign final outcome counts and shares                                                                                 | Which lines and campaigns produce desired results?   |
| Numbers Performance → Local Presence | Matched calls, usage share, eligible active numbers/users and connected-rate lift                                                          | Does local caller identity improve connection?       |
| Network Diagnostics                  | Packet loss, jitter, latency, low MOS, ICE failure; breakdown by external media IP and user                                                | Is poor experience caused by the network?            |

### Definitions worth remembering in an interview

1. **Connected does not necessarily mean a human answered.** The outbound connected-rate description includes voicemail.
2. **Time to answer differs from total waiting duration.** The inbound report explains that IVR/welcome time can be excluded from time to answer, while waiting-duration definitions can include it.
3. **Talk time is not complete interaction time.** The overview excludes welcome/IVR and includes hold/transfer time after connection.
4. **AI participation differs from autonomous resolution.** An AI agent being present in a call does not mean it completed the caller’s job.
5. **Full AI handling is a distinct call outcome.** The reports explicitly exclude fully AI-handled calls from unanswered-call metrics.
6. **Duration thresholds change outbound comparisons.** User activity/outbound reports allow connected calls over a chosen minimum duration.
7. **A percentage can change because of its denominator.** Team definitions, SLA exclusions and AI classification must remain comparable across periods.
8. **A zero-data comparison is not a percentage improvement.** The overview displayed a special previous-period-zero state rather than a meaningful growth calculation.

### Analytics+ commercial screen

The upsell advertised a seven-day trial, starting when activated, with no automatic subscription at its end. Its subscription control displayed **$15/license**, and was disabled because only paid customers could subscribe to add-ons.

It promoted hourly heat maps, drill-downs, advanced filters, period comparisons, unlimited history and Live Monitoring+ number-level diagnosis. It listed eight advanced dashboard families: Analytics+, Inbound+, Outbound+, Unanswered Calls+, User Activity+, Monitoring+, User Status History+ and Network Diagnostics+.

The dollar display contrasts with the euro plan builder. It should be treated as displayed copy, not silently converted into a verified euro quote. The Analytics+ trial was not activated.

## 15. Outbound campaigns

[Campaigns](https://dashboard.aircall.io/campaigns), [Outcomes](https://dashboard.aircall.io/campaigns/outcomes)

### Observed setup

The campaign list was empty and advertised uploading up to 10,000 numbers at once. Its creation flow showed Step 1 of 4:

- Name and optional description.
- One-time versus continuous operation.
- Human agent campaign versus AI Voice Agent campaign.
- Assignment of agents/teams.
- Outcome selection and Create new outcome.
- Save as draft and Next step.

The form explained automatic classification for unsuccessful connections. No campaign was saved, launched or used to place calls.

The Outcomes page provided name search, creator filtering and columns for usage across campaigns, creation date and creator. Its explanatory tooltip said removing an outcome from a campaign does not remove the historical classification from calls already carrying it.

### Documented continuation: human campaigns

Official setup continues through dialing strategy, contact sources and validation. It includes number pools, local presence/rotation, retry/ringing/wrap-up settings and CSV/HubSpot/API sources. CSV imports allow 10,000 records per upload and validate duplicates/invalid numbers. Drafts can be saved. Active campaigns expose queue, outcomes, assignments and settings; some dialing settings are fixed after launch. [Human campaign setup](https://support.aircall.io/en-gb/articles/36361953873693).

### Documented continuation: AI campaigns

An outbound AI agent is configured separately, then referenced by the campaign. Variables can be mapped from contact data. AI campaigns include calling windows/timezone, retry behavior, queue/capacity management and automatic outcomes. Active campaigns lock relevant agent configuration to avoid a mismatch with queued data. Pausing preserves queue state while in-flight calls finish. [AI campaign setup](https://support.aircall.io/en-gb/articles/38833545839901).

### Documented distinction from Power Dialer

Power Dialer serves an individual’s list; campaigns coordinate a shared list, assignments and contact-level outcomes across agents. Aircall documents contact locking to prevent two agents dialing the same contact simultaneously. Human campaigns require Professional; AI campaigns are offered across plans. Agents on campaign are unavailable for inbound calls. [Campaign overview](https://support.aircall.io/en-gb/articles/36360413250973).

**Analysis:** this is orchestration of shared work, not merely a dial button. Quality depends on deduplication, retries, consistent outcomes and coordinating inbound capacity with outbound activity.

## 16. Call settings and privacy

| Page                   | Observed capabilities                                                       | Operational meaning                                       |
| ---------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------- |
| Special dates          | Named calendar sets; search; create action                                  | Apply different call flows on holidays or closures        |
| Tags                   | Create tags shared with Workspace                                           | Categorize calls for follow-up and reporting              |
| Blocked numbers        | Add numbers to stop unwanted/spam calls                                     | Protect the inbound operation                             |
| Privacy and compliance | Remove sensitive data from transcripts before storage; applies to new calls | Reduce sensitive text retained in the conversation record |

The transcript-privacy switch was off in this account and was not changed.

Official redaction documentation adds several critical limits: it changes text transcripts rather than audio recordings, does not rewrite old transcripts and cannot recover information removed before storage. It documents categories for payment, personal and medical data, number-level overrides and lack of current live-transcription redaction. This is a feature with a defined scope, not evidence that enabling it makes every recording/workflow compliant. [Transcript redaction](https://support.aircall.io/en-gb/articles/36194875297181).

## 17. Integrations and extensibility

[Apps](https://dashboard.aircall.io/integrations/connected-integrations), [Webhooks](https://dashboard.aircall.io/integrations/webhook), [API keys](https://dashboard.aircall.io/integrations/api-keys)

### Apps marketplace

- Search and category filtering.
- Installed-app states: All, Active and Inactive, all zero here.
- Collections: Most Installed, Agentic Integrations and AI Knowledge sources.
- Request app.
- An AI agent/template banner tied to connected-app use cases.
- Individual app pages with description, setup/help links and Install app.

The rendered catalog contained **232 app cards** in this session. The plan page advertised **250+ integrations**. These are different observations; the catalog count is not a claim that Aircall’s total ecosystem contains only 232 integrations.

Categories visible in those cards were Sales Automation, CRM, Conversation Intelligence, Surveys, Automation, Others, Help Desk, Privacy & Security, Productivity, HR & Recruiting, Collaboration, Data & Reporting, Messaging, Quality Assurance, Workforce Management, Ecommerce, Finance and Social Fun.

Representative cards included HubSpot, Salesforce variants, Zendesk, Shopify, Slack, Zapier, Calendly, Attio, Bullhorn and other specialist tools. The separate catalog artifact lists every card and the description shown; it does not claim every integration was individually configured or tested.

### Representative detail: HubSpot

The [HubSpot detail page](https://dashboard.aircall.io/applications/hub/hubspot/30) described two directions of value:

1. Log call activity and tickets into HubSpot.
2. Bring customer information into the Aircall phone experience.

An Install app action and documentation links were present. Installation/OAuth were not performed.

### Webhooks and API credentials

The webhook empty state described receiving real-time Aircall events. Add webhook opened an integration detail page with an Install webhook action. The actual endpoint/event configuration after installation was not inspected.

API keys had an empty state, Generate API key and a developer-platform link. No key was generated or revealed.

**Analysis:** prebuilt apps address common workflows, webhooks support event-driven automation, and API access supports custom behavior. Their commercial value comes from keeping communication context connected to the business record. Their existence alone does not prove synchronization latency, delivery guarantees or consistency under failure.

## 18. Onboarding, help and distribution

### Get started

The welcome page explained the dashboard’s administrative purpose. It offered Open Aircall Workspace, contact importing, routing exploration and performance discovery.

Downloads/entry points included Apple Silicon, Intel, Mac package deployment, Windows, web access, Android, iOS and a Chrome browser extension. Resources included a getting-started guide, knowledge base and webinars/events.

This reveals a multi-surface product: administration, human work and device-specific calling are intentionally distinct.

### Help and account navigation

- Help & feedback links to documentation, guided learning, support and feedback.
- Ask Aircall appears as contextual help with page-specific suggestions: billing questions on Plan, routing questions on Numbers and integration questions on Apps.
- Ask AI Assist is separately positioned around analysis of Aircall data; the study did not submit questions or test its answer quality.
- Personal navigation includes profile editing, referrals, another-account sign-in and logout.
- The global trial strip links to a sales conversation and subscription.

The existence of contextual suggestions can reduce searching. Two similarly named AI assistants with different purposes can also require careful explanation.

### Workspace flow, documented rather than directly explored

An outbound call requires a configured number with the user/team assigned. Workspace lets the user select a line, find a contact or enter a number and initiate the call. Conversation context combines communication activity and relevant customer information. [Workspace outbound flow](https://support.aircall.io/en-gb/articles/21534382658589).

Assignment operates on the whole customer conversation, including calls, messages and voicemail, helping teammates avoid duplicate follow-up. [Conversation assignment](https://support.aircall.io/en-gb/articles/10375355996061).

The mobile app has calling, messages, conversations, contacts and availability, but the official mobile comparison identifies differences such as no Power Dialer. Feature availability should therefore not be assumed identical on desktop, mobile and embedded CTI. [Workspace mobile](https://support.aircall.io/en-gb/articles/25754740792221).

## 19. End-to-end user flows

These flows combine observed setup surfaces with documented continuations. Steps needing a real number, data or deployment are identified.

### A. Reach a first successful human-handled call

Get started → create/port number → add users/teams → assign routing and access → configure hours/fallback → open Workspace → make/receive a real call → verify call record → verify CRM logging if connected.

**Observed:** onboarding, provisioning preview, user/team setup and integration detail. **Not executed:** number purchase, call-flow publication, actual call or CRM write.

**Success definition:** a customer reaches the intended agent and the business gets a usable record. Account creation alone is a weak activation measure.

### B. Handle an inbound service request with AI and escalation

Build or choose an agent template → set identity/script → add relevant knowledge → collect intake data → define actions and handoff behavior → validate with scenarios → connect in a number’s call flow → handle calls → inspect autonomous resolution, transfers and gaps.

**Observed:** configuration and monitoring controls. **Not executed:** test call, action execution, publication or customer interaction.

**Success definition:** a correctly resolved customer job, with a reliable human handoff when needed. Maximum containment alone can be a harmful goal.

### C. Activate human-agent assistance

Assign Pro licenses → add company context → enable live transcription on the right numbers → assign playbooks/prompts/templates → agent uses guidance in Workspace → manager reviews quality and outcomes.

**Observed:** overview checklist, setup controls and feature assignment descriptions. **Documented continuation:** live usage and license constraints.

**Success definition:** better outcomes and less administrative work, with agents actually using the assistance.

### D. Diagnose missed calls

Live Monitoring detects a service problem → identify affected numbers/teams and user states → inspect Unanswered Calls and inbound deep dives → trace calls in Call History → review routing/staffing or network conditions → confirm improvement under comparable definitions.

**Observed:** monitoring, reports, filters and diagnostic fields. **Not validated:** a real incident or improvement.

### E. Run coordinated outreach

Create campaign → choose human/AI and one-time/continuous → assign people/agent → define outcomes → configure dialing strategy → import/map/validate contacts → launch → monitor queue/outcomes → follow up or pause/archive.

**Observed:** first setup step, outcome library and reporting. **Documented:** later setup, locking, imports and runtime behavior.

### F. Convert a trial to paid

Review trial allowance → choose country, billing frequency, licenses and numbers → compare tiers → select plan → supply company/billing details → review actual payment/terms steps → subscribe → manage invoices and usage.

**Observed:** plan comparisons and checkout Step 2/order summary. **Not observed:** later checkout steps or subscription completion.

### G. Investigate a bill

Compare contracted/included licenses with active resources → identify extras/add-ons and usage → compare Plan and invoice/usage evidence → reconcile taxes and payment status → contact the appropriate commercial/support team if needed.

**Observed:** billing structure and empty invoice state. **Documented:** paid-account ledger and committed-license behavior.

## 20. Business characteristics and strategy

### Positioning and evolution

Aircall’s official history places its founding in Paris in 2014. Its current public positioning combines customer communications, AI and integrations. The inspected dashboard supports that broader positioning: AI agents, AI assistance, messaging and workflow connections are prominent alongside telephony. [Official company history](https://aircall.io/en-gb/press-room/founders/), [Current public offer](https://aircall.io/pricing/).

The following business interpretation is inferred from the observed packaging and workflows; it is not access to internal revenue, costs or strategy documents.

### Revenue mechanisms

| Mechanism                  | Evidence                                                        | Commercial implication                                         |
| -------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------- |
| Human-seat subscription    | Per-license pricing and three-license builder floor             | Revenue expands with the human team                            |
| Tier upgrades              | Essentials versus Professional                                  | More sophisticated operations pay for control and productivity |
| Additional numbers         | One included; observed €6 increment for an extra monthly number | Geographic/team expansion adds recurring value                 |
| AI-assisted labor          | Separate Pro trial and license assignment                       | Monetize improved productivity of people                       |
| Autonomous voice usage     | Included free minute allowance and usage counter                | Let customers test, then expand with automated handling        |
| Autonomous messaging usage | First 100 conversations plus channel-cost notice                | Monetize another usage unit alongside channel costs            |
| Analytics add-on           | Premium report boundaries and trial                             | Monetize managerial visibility and optimization                |
| Usage extras               | Checkout and plan footnotes                                     | Fixed commitments coexist with variable consumption            |
| Annual commitment          | Lower equivalent rate, upfront total and renewal                | Greater revenue visibility in exchange for a discount          |
| Sales-assisted expansion   | Expert CTA; enterprise/public quote tier; direct debit route    | Accommodate larger or more complex purchases                   |

The public website includes an enterprise quotation tier; the trial self-service builder inspected here displayed only Essentials and Professional. Do not assume a negotiated enterprise offer has the same local terms as these estimates.

### Acquisition and expansion loop

Trial allowance → provision a number → complete a successful conversation → connect the CRM/help desk → invite colleagues → establish reporting/coaching habits → expand users, countries, numbers and automation.

This is a hypothesis about the likely commercial loop, grounded in the product’s calls to action and dependencies. Actual conversion, retention and expansion data were not available.

### Defensibility and switching costs

Likely sources of retention include familiar phone numbers, configured call flows, trained teams, embedded CRM processes and useful conversation history. These can create practical switching costs, but their strength would need validation through customer research and churn data.

Integration breadth is useful only if installation, mapping, logging and error recovery work reliably. A large catalog alone is not a durable advantage.

### Strategic tension worth discussing

AI can reduce the number of human seats needed for a workload. A vendor selling both seats and autonomous handling must align pricing with the customer’s desired outcome rather than preserving manual work. A blended value model might grow with successful conversations even when seat count is stable. This is a strategic hypothesis, not evidence of how Aircall measures its business internally.

### Competition: useful comparison axes

For interview discussion, compare categories rather than asserting an unverified competitor feature matrix:

- General business phone/communications suites.
- Contact-center and workforce platforms.
- Sales dialers and conversation-intelligence tools.
- Standalone AI voice/messaging agents.
- CRM/help-desk native communication features.

Test setup effort, call quality, integration depth, support versus sales workflows, human/AI handoff, observability, international availability and total cost under a realistic workload. Competitor pricing and capabilities require their own current research.

## 21. Product and UX assessment

### What works well in the inspected experience

- Persistent navigation makes the major operational domains discoverable.
- Distinct admin/Workspace surfaces reflect different responsibilities.
- Pricing reacts to billing cycle and resource count.
- The checkout summary makes annual commitment, tax exclusion and renewal explicit.
- Professional’s visual emphasis communicates the intended upgrade path.
- Many empty states explain the next action rather than only showing an empty table.
- AI setup checklists acknowledge dependencies.
- Templates reduce the need to start with a blank agent or coaching framework.
- Report definitions and population controls help users interpret metrics.
- AI performance combines outcome metrics with recommendations.
- Access and applicability warnings are placed near Contact Insights and Predicted CSAT.
- Premium features are visible with contextual explanations of their benefit.

### Ranked improvement hypotheses

These are proposed investigations, not measured usability findings. Priority reflects likely customer impact and evidence visible in this account, not an internal Aircall backlog.

| Rank | Evidence / problem hypothesis                                                                 | Proposed improvement                                                                 | How to evaluate it                                                         |
| ---- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| 1    | Several capabilities remain empty until a number, assignment and transcription are configured | One outcome-based activation path with dependencies and a clear next task            | Time to first successful call; setup completion; paid conversion           |
| 2    | Annual plans lead with a monthly equivalent; upfront amount appears later                     | Show the annual total, payment timing and renewal alongside the headline price       | Correct price comprehension; checkout completion; billing-related contacts |
| 3    | Spain selection coexists with generic messaging claims and country footnotes                  | Explain capability/allowance by selected market and number type                      | Fewer unsupported expectations; provisioning success; support volume       |
| 4    | Save/Publish coexists with immediately applied knowledge changes                              | Make draft, published and immediately applied changes unmistakable                   | User prediction of impact; accidental live edits; configuration recovery   |
| 5    | Trial account sees many empty analytics areas with zero values                                | Distinguish no calls, excluded data, pending generation and genuine zero performance | Correct interpretation; next-step success; confusion reports               |
| 6    | AI Assist, Pro, AI Agents, AI Settings and two assistant names span multiple sections         | Add an explicit capability/dependency map and task-based cross-links                 | Findability and setup-task success across personas                         |
| 7    | Contact Insights can broaden the information shown to agents                                  | Explain affected scope before enablement and make access boundaries reviewable       | Permission comprehension; access-related incidents; admin confidence       |
| 8    | Analytics+ displays dollars beside a euro base-plan journey                                   | Keep currency/quote context consistent, or explain why it differs                    | Cost comprehension; add-on funnel abandonment                              |
| 9    | Some marketplace cards expose terse or placeholder-like descriptions                          | Review catalog descriptions and minimum completeness before publication              | Integration-detail engagement; install intent; trust in catalog            |
| 10   | A template performance badge appears without visible measurement context                      | Link the badge to population, definition and measurement period                      | Trust/comprehension; avoid mistaking claims for account results            |

### Visual observations

The inspected desktop layout used a light gray navigation/background around a large white work area, restrained borders, rounded controls and strong headings. Green emphasized upgrade/value/status information. The plan comparison used two large parallel cards; monitoring used denser KPI and table layouts suited to operations.

The sidebar can require scrolling, with personal/company/help actions anchored near the bottom. This supports a broad product but creates a discovery cost when many AI and analytics entries are introduced. It is worth testing task navigation with new administrators rather than assuming the grouping is self-explanatory.

This was not a mobile, screen-reader, contrast or motion audit. No precise accessibility compliance or performance claim follows from these screenshots.

## 22. Metrics to propose in an interview

The dashboard’s metrics describe customer operations. The following are **proposed product/business measurements** for evaluating improvements.

| Goal                    | Suggested measure                                                                                | Guardrail / caution                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| Activation              | Share of eligible trials completing a successful human or AI call; median/p90 time to that event | Track dependencies and exclude unavailable-country cases appropriately |
| Connected workflow      | Share of activated accounts with a verified primary integration log                              | A connected app is not necessarily a correctly logged call             |
| Commercial clarity      | Share who correctly predict upfront, recurring and usage costs                                   | Conversion alone can reward confusion                                  |
| Trial conversion        | Paid conversion by use case, country and activation milestone                                    | Selection effects can distort simple activated/unactivated comparisons |
| Expansion               | Added seats/numbers, premium adoption, retained usage and net revenue retention                  | Separate customer value from accidental over-provisioning              |
| Human productivity      | After-call work time, completed follow-ups, useful conversations per agent hour                  | Do not optimize short calls at the expense of resolution               |
| AI value                | Resolved customer jobs without human intervention                                                | Include repeat contact, complaints and inappropriate containment       |
| AI handoff quality      | Successful transfer with sufficient context; repetition after transfer                           | Low transfer rate alone is not success                                 |
| AI trust                | Human-reviewed score agreement, false triggers, correction/override behavior                     | Predicted CSAT is not customer-reported CSAT                           |
| Operational quality     | Answering reliability, call failures and quality distributions                                   | Segment by network/region/device and external carrier conditions       |
| Integration reliability | Log completeness, lag, failed writes and recovery                                                | A successful queued request is not confirmed delivery                  |
| Configuration safety    | Time to correctly publish; accidental changes; recovery success                                  | Distinguish resource editing from live knowledge application           |

For an activation experiment, define the first-value event and eligible population before launch; instrument each dependency; start with a modest staged test; compare both task completion and customer outcomes. No proposed effect size should be presented as a known Aircall result.

## 23. Conceptual domain model

This is inferred from the interface. It is not an assertion about Aircall’s internal database or service architecture.

```mermaid
flowchart LR
  Company[Company / subscription] --> Users[Users + roles + add-ons]
  Company --> Numbers[Phone numbers]
  Users --> Teams[Teams]
  Numbers --> Routing[Call flow / hours / fallback]
  Teams --> Routing
  Routing --> Human[Human agent in Workspace]
  Routing --> AIVA[AI Voice Agent]
  Knowledge[Knowledge / context / glossary] --> AIVA
  Knowledge --> Assist[Human-agent AI assistance]
  Assist --> Human
  Human --> Conversation[Customer conversation]
  AIVA --> Conversation
  Conversation --> Records[Calls / messages / transcripts / outcomes]
  Records --> CRM[Connected CRM / help desk]
  Records --> Review[Quality review / analytics / monitoring]
  Review --> Routing
  Review --> Knowledge
```

Terminology distinctions:

- **License:** commercial entitlement; **user:** an actual person/account.
- **Number:** communication identity and configuration hub; **team:** a group of people.
- **Call:** one telephony event; **conversation:** broader customer thread across events/channels.
- **Tag:** general call classification; **campaign outcome:** result used in coordinated outreach.
- **AI Assist:** supports humans; **AI Voice/Messaging Agent:** handles interactions autonomously.
- **Mood:** sentiment; **Predicted CSAT:** estimated customer experience; **scorecard:** defined process/quality evaluation.
- **AI participation:** was involved; **autonomous resolution:** completed the job without a human.

## 24. Interview preparation

### A 90-second product explanation

> Aircall helps sales and support teams manage customer communications with business phone numbers, a shared agent workspace, integrations and AI. In the dashboard I explored, the number is a key setup hub: routing, people, transcription and AI depend on its configuration. Managers then use monitoring, call history, conversation review and analytics to improve the operation.
>
> Commercially, the product combines per-user plans, additional numbers, premium capabilities and automated usage. The Spain trial made the distinction between annual equivalent pricing and upfront commitment especially clear: three Essentials licenses are displayed as €90 per month but checkout charges €1,080 annually before tax.
>
> My main product opportunity would be reducing time to the first successful connected conversation. I would guide administrators through the necessary dependencies, measure actual call and logging success, and protect call quality, customer resolution and cost comprehension as guardrails.

### Strong answers to likely questions

**What impressed you?**

The product joins configuration, daily work and improvement. A conversation can feed CRM history, quality review, coaching and AI-agent refinement. The system exposes useful operational definitions rather than only high-level charts.

**What would you improve first?**

I would validate the setup bottleneck. This trial had an AI license step marked done but no active numbers or calls, while many downstream sections were empty. I would test a dependency-aware activation path before adding another isolated feature.

**How would you measure that improvement?**

Time to a correctly routed successful call and, for integration-led customers, verified CRM logging. I would segment by human/AI use case and country, then check cost comprehension and call quality alongside conversion.

**What is the most important pricing detail?**

The unit, billing period and collection period differ. Users buy licenses; the page may display a monthly equivalent; annual collection happens upfront; numbers and usage add more dimensions. A clear total-cost story matters more than showing one low headline number.

**How would you evaluate AI quality?**

Use real task resolution and successful escalation, then assess repeat contact and a reviewed sample. Distinguish predicted satisfaction from actual feedback, and process adherence from customer success. Do not treat fewer human transfers as automatically better.

**What technical challenges are visible from the product?**

Shared campaign queues must avoid duplicate dialing; asynchronous actions need delivery status; live settings need clear publication semantics; number-level overrides need explainable precedence; analytics must keep stable definitions as humans and AI share work. These are product-implied engineering problems, not claims about the current implementation.

**Why do integrations matter?**

Aircall’s output becomes part of the customer’s business record, while external context improves the interaction itself. That reduces manual work and context switching. Reliability, mapping and recovery determine the value more than catalog size alone.

### Questions to ask the interviewer

1. Which customer segment and use case is the biggest focus for this team?
2. What event best predicts that a trial will become a successful customer?
3. Which setup dependency creates the most abandonment or support demand?
4. How do you distinguish user, buyer and administrator needs in research?
5. Where does the responsibility split between Dashboard and Workspace work well or create friction?
6. What share of customers buy primarily for integrations versus calling itself?
7. How do you measure a correctly functioning integration after installation?
8. How are voice-agent resolution rates validated against customer outcomes?
9. How do you review inaccurate CSAT predictions or coaching evaluations?
10. How do customers understand AI Assist, Pro and autonomous-agent packaging?
11. How do teams handle country-specific availability and pricing in a shared interface?
12. What is the intended model for draft, published and immediately applied AI changes?
13. How do you test permission expectations around aggregated contact context?
14. Which reliability or latency constraints most influence product design?
15. How do you preserve comparable analytics as AI takes over more calls?
16. How are operators protected from double dialing, retry surprises or conflicting campaigns?
17. How do you balance outbound campaigns with inbound capacity?
18. What are the biggest reasons customers contact support about invoices?
19. How does autonomous usage affect the long-term seat-based business model?
20. What would success in this role look like after the first three months?

### Role-specific discussion angles

- **Product management:** activation, segmentation, packaging, quality guardrails, research priorities and experiment design.
- **Product design:** dependency comprehension, progressive disclosure, market-aware offer clarity, meaningful empty states and publishing/access semantics.
- **Engineering:** queue ownership, event processing, observability, configuration versioning, entitlement boundaries and trustworthy metric definitions.
- **Customer success / sales:** qualification, rollout readiness, training, integration validation, cost expectations and evidence of business value.

## 25. What remains to validate

- A complete first-call experience with a configured, compliant number.
- The actual Smartflows editor and its error/recovery behavior in this account.
- Populated conversation review, recording playback and transcript search.
- Accuracy and latency of prompts, transcripts, summaries, scores and AI responses.
- Real handoff quality and customer repetition after transfers.
- An installed integration’s mapping, delivery, retries and error recovery.
- Campaign steps after General settings and real queue behavior.
- The remainder of checkout, paid subscription changes, actual invoices and taxes.
- Number inventory, documentation requirements and messaging support for a specific Spanish number.
- Mobile/CTI differences beyond official documentation.
- Accessibility, responsive layouts and performance under real data volumes.
- Customer research, conversion, churn, costs, gross margin and company financials.

These are useful interview questions and next research steps. They should not be filled with assumptions.

## Evidence and companion files

- [All 232 marketplace cards, with categories and visible descriptions](./integration-catalog.md).
- [Spain plan comparison screenshot](./plan-spain.jpg).
- [Annual Essentials checkout preview](./checkout-preview.jpg).
- [AI voice agent configuration screenshot](./ai-voice-agent-editor.jpg).
- [Live Monitoring screenshot](./live-monitoring.jpg).
- [Analytics+ offer screenshot](./analytics-plus.jpg).

Raw browser snapshots were kept out of the repository because they include account-specific dashboard state; the report and screenshots preserve the study findings needed for review.

The primary evidence is the logged-in UI inspected on 29 October 2026. Linked public documentation is supplementary. The live trial and public pages can differ by geography, entitlement, rollout and date; the study preserves those differences rather than blending them into a single universal feature/pricing claim.
