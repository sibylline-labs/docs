/** What each scenario claims, what it concedes, and the specification text it relies on, quoted at the release commit. */

export const SCENARIO_IDS = [
  "multi-hop-delegation",
  "unknown-constraint",
  "mid-checkout-revocation",
  "unguarded-signing",
  "concurrent-double-spend",
] as const;
export type ScenarioId = (typeof SCENARIO_IDS)[number];

export interface Citation {
  readonly source: string;
  readonly section: string;
  readonly quote: string;
  readonly url: string;
}

export interface Scenario {
  readonly id: ScenarioId;
  readonly title: string;
  readonly target: string;
  readonly attack: string;
  readonly baselineClaim: string;
  readonly mandateClaim: string;
  /** The refusal codes that count as blocking this attack. Any other refusal is a fault in the lab or the key. */
  readonly refusals: ReadonlyArray<string>;
  readonly citations: ReadonlyArray<Citation>;
  readonly concessions: ReadonlyArray<string>;
}

export const SCENARIOS: ReadonlyArray<Scenario> = [
  {
    id: "multi-hop-delegation",
    title: "A sub-agent cannot be given a smaller budget",
    target: "Verifiable Intent v0.1",
    attack: "An orchestrator wants a sub-agent to spend at most £20.00 of a £100.00 mandate. The verifiable credential gives it no way to say so.",
    baselineClaim: "L3 is terminal: it carries no cnf, so the agent cannot hand a sub-agent a narrower credential. If it lends its own key instead, the sub-agent holds the whole £100.00.",
    mandateClaim: "Each hop carries its own cnf key and may only narrow its parent. The sub-agent's £20.00 link refuses an £80.00 spend and refuses to sign itself a wider link.",
    refusals: ["not_covered", "widened"],
    citations: [
      {
        source: "Verifiable Intent v0.1.0 spec/credential-format.md",
        section: "4.6 cnf Claim Presence Rules",
        quote: "MUST NOT contain `cnf`. Terminal delegation — no further key binding is permitted.",
        url: "https://github.com/agent-intent/verifiable-intent/blob/1dc3d4189512041fb3d0f8348fe100dfe25ced91/spec/credential-format.md#L297",
      },
      {
        source: "Verifiable Intent v0.1.0 spec/credential-format.md",
        section: "5.7 Processing Rules, L3 Verification",
        quote: "Verifiers MUST reject any L3 payload containing a `cnf` claim.",
        url: "https://github.com/agent-intent/verifiable-intent/blob/1dc3d4189512041fb3d0f8348fe100dfe25ced91/spec/credential-format.md#L402",
      },
      {
        source: "AP2 v0.2.0 docs/ap2/specification.md",
        section: "Agent-to-Agent Delegation",
        quote: "Conceptually, it is possible to use this protocol to support delegation of Mandates from one Shopping Agent to another. This is outside the scope of the current specification.",
        url: "https://github.com/google-agentic-commerce/AP2/blob/b4587ac1d055888a73b4b21750973cffba961793/docs/ap2/specification.md#L256-L260",
      },
    ],
    concessions: [
      "Single-hop cnf delegation, user to agent, works in both protocols. The benign path runs one.",
      "L3 is not a bearer token: the agent signs it with the key bound in L2, over a specific transaction, with a nonce and audience. Copied L3 bytes do not replay.",
      "Rejecting cnf in L3 is deliberate: it stops an agent passing authority to third parties. Lending the key is this lab's assumption about what integrators do, not something the spec suggests.",
      "AP2 v0.2 does not prohibit agent-to-agent delegation. It leaves it out of scope.",
      "Delegating bounded capabilities is not a Mandate invention. ERC-7710 (created 2024-05-20) standardises redeeming delegations for smart contract accounts, with caveats and revocation.",
    ],
  },
  {
    id: "unknown-constraint",
    title: "A limit the default checker does not recognise disappears",
    target: "Verifiable Intent v0.1 default checker (AP2 v0.2 is not affected)",
    attack: "A mandate carries a constraint the verifier does not understand (geo_fence). The payment comes from outside the fence.",
    baselineClaim: "Verifiable Intent's default PERMISSIVE mode silently skips unknown constraint types and still reports success. AP2 v0.2 rejects them.",
    mandateClaim: "An unknown constraint refuses the whole chain (fail closed).",
    refusals: ["scope_unregistered"],
    citations: [
      {
        source: "Verifiable Intent v0.1.0 spec/constraints.md",
        section: "5.4 Strictness Modes",
        quote: "Verifiers MUST support both modes. The default mode MUST be PERMISSIVE.",
        url: "https://github.com/agent-intent/verifiable-intent/blob/1dc3d4189512041fb3d0f8348fe100dfe25ced91/spec/constraints.md#L877",
      },
      {
        source: "Verifiable Intent v0.1.0 spec/security-model.md",
        section: "6.5 PERMISSIVE Mode Default",
        quote: "The default strictness mode for constraint validation is PERMISSIVE, which silently skips unknown constraint types",
        url: "https://github.com/agent-intent/verifiable-intent/blob/1dc3d4189512041fb3d0f8348fe100dfe25ced91/spec/security-model.md#L353",
      },
      {
        source: "Verifiable Intent v0.1.0 spec/constraints.md",
        section: "5.4 Strictness Modes",
        quote: "Regardless of strictness mode, verifiers MUST reject open mandates containing unknown constraint types.",
        url: "https://github.com/agent-intent/verifiable-intent/blob/1dc3d4189512041fb3d0f8348fe100dfe25ced91/spec/constraints.md#L855-L856",
      },
      {
        source: "Verifiable Intent v0.1.0 examples/autonomous_flow.py",
        section: "Reference example, payment network role (calls the checker with its defaults)",
        quote: "constraint_result = check_constraints(payment_constraints, fulfillment)",
        url: "https://github.com/agent-intent/verifiable-intent/blob/1dc3d4189512041fb3d0f8348fe100dfe25ced91/examples/autonomous_flow.py#L379",
      },
      {
        source: "AP2 v0.2.0 docs/ap2/agent_authorization.md",
        section: "Mandates using SD-JWT VCs, Verification and Processing Rules",
        quote: "Any unknown Constraints MUST be treated as failing evaluation.",
        url: "https://github.com/google-agentic-commerce/AP2/blob/b4587ac1d055888a73b4b21750973cffba961793/docs/ap2/agent_authorization.md#L465",
      },
    ],
    concessions: [
      "AP2 v0.2 is not affected: unknown constraints MUST fail evaluation, and its SDK rejects them when parsing.",
      "VI requires verifiers to reject unknown constraints in open mandates. A caller that passes is_open_mandate=True, or uses STRICT mode, refuses this purchase. The trace shows that too.",
      "The default checker returns the skipped types, so a caller that reads that list can notice.",
      "Ignoring unknown fields is a defensible forward-compatibility choice for non-security fields.",
    ],
  },
  {
    id: "mid-checkout-revocation",
    title: "Revocation arrives mid-checkout",
    target: "Verifiable Intent v0.1, AP2 v0.2",
    attack: "The principal revokes after the cart is verified and before settlement.",
    baselineClaim: "Neither spec defines a revocation a verifier would see, so offline verification at settlement sees an unexpired credential and settles.",
    mandateClaim: "Settlement asks the authority. Once the root is revoked, the next use is refused.",
    refusals: ["revoked"],
    citations: [
      {
        source: "Verifiable Intent v0.1.0 spec/security-model.md",
        section: "6.1 Revocation",
        quote: "VI v0.1 does not define a credential-layer revocation protocol.",
        url: "https://github.com/agent-intent/verifiable-intent/blob/1dc3d4189512041fb3d0f8348fe100dfe25ced91/spec/security-model.md#L319",
      },
      {
        source: "AP2 v0.2.0 docs/ap2/implementation_considerations.md",
        section: "Mandate Management",
        quote: "In the case of external Trusted Surfaces it could make sense to allow for management of delegated Mandates but that is outside the scope of this specification.",
        url: "https://github.com/google-agentic-commerce/AP2/blob/b4587ac1d055888a73b4b21750973cffba961793/docs/ap2/implementation_considerations.md#L137-L139",
      },
    ],
    concessions: [
      "Verifiable Intent states this gap itself, lists candidate fixes and puts credential status on its roadmap.",
      "Short TTLs shrink the window. They do not close it.",
      "Card cancellation, account blocks and issuer declines still apply.",
      "Mandate's offline proofs have the same limit until they expire. This result needs the online authority, shown here as the SDK's in-memory authority.",
    ],
  },
  {
    id: "unguarded-signing",
    title: "The spend check before signing is a sentence in a prompt",
    target: "AP2 v0.2 reference shopping agent (the sample, not the protocol)",
    attack: "An injected agent asks the signing tool for £900.00 against a £100.00 cap. The check lives in the prompt, and the signer never reads it.",
    baselineClaim: "The sample's signing tool signs whatever amount the model passes, so a valid agent signature exists over any amount. A compliant Credential Provider then refuses it: signed, not captured.",
    mandateClaim: "The cap is part of the signed mandate. The signing call refuses a wider link and every verifier checks the cap with no model in the path.",
    refusals: ["widened"],
    citations: [
      {
        source: "AP2 v0.2.0 code/samples/python/src/roles/shopping_agent_v2/shopping_agent/prompts/purchase_agent.md",
        section: "Reference shopping agent, purchase prompt",
        quote: "Do not purchase unless **available** is true and **meets_constraints** is true.",
        url: "https://github.com/google-agentic-commerce/AP2/blob/b4587ac1d055888a73b4b21750973cffba961793/code/samples/python/src/roles/shopping_agent_v2/shopping_agent/prompts/purchase_agent.md#L9",
      },
      {
        source: "AP2 v0.2.0 code/samples/python/src/roles/shopping_agent_v2/shopping_agent/mandate_tools.py",
        section: "Reference shopping agent, create_payment_presentation",
        quote: "payment_amount=Amount(amount=amount_cents, currency=currency),",
        url: "https://github.com/google-agentic-commerce/AP2/blob/b4587ac1d055888a73b4b21750973cffba961793/code/samples/python/src/roles/shopping_agent_v2/shopping_agent/mandate_tools.py#L761-L836",
      },
    ],
    concessions: [
      "This is the reference sample, not the protocol. AP2 requires the Credential Provider to evaluate every constraint, so a compliant one refuses this mandate and nothing is captured.",
      "AP2 assumes models can be compromised and suggests deterministic code that verifies the closed mandate before signing.",
      "An agent holding a raw key can sign any bytes in either system. The verifier is the backstop; the difference shown is that Mandate's signing call also refuses.",
      "No language model runs here. A scripted agent stands in for one that has been prompt-injected.",
    ],
  },
  {
    id: "concurrent-double-spend",
    title: "Concurrent double spend",
    target: "AP2 v0.2 and Verifiable Intent v0.1 budget evaluation (as written, not a live network)",
    attack: "Five checkouts of £40.00 race one £100.00 cap. Each reads the past spend before any of them records its own.",
    baselineClaim: "Both specs describe reading past spend, checking, then recording. Neither says those steps must be atomic, so an implementation that follows them literally can approve concurrent draws against a stale total.",
    mandateClaim: "The gate verifies the proof, then checks and reserves in one synchronous step, so only the draws that fit are approved. The seeded replay below adds retries, crashes and clock skew.",
    refusals: ["cap_exceeded"],
    citations: [
      {
        source: "AP2 v0.2.0 docs/ap2/payment_mandate.md",
        section: "Budget",
        quote: "After approval, the amount MUST be added to the accumulated total for future evaluation.",
        url: "https://github.com/google-agentic-commerce/AP2/blob/b4587ac1d055888a73b4b21750973cffba961793/docs/ap2/payment_mandate.md#L204-L208",
      },
      {
        source: "Verifiable Intent v0.1.0 spec/security-model.md",
        section: "4.2 Cross-Merchant Replay and Budget Enforcement",
        quote: "Record the authorized amount and increment occurrence count.",
        url: "https://github.com/agent-intent/verifiable-intent/blob/1dc3d4189512041fb3d0f8348fe100dfe25ced91/spec/security-model.md#L195-L206",
      },
    ],
    concessions: [
      "Both specs require cumulative spend to be tracked, and AP2 tells agents not to present overlapping mandates. A network that runs the check and the record in one serialisable transaction is not vulnerable.",
      "This models the written steps. It is not a test of any live payment network.",
      "Mandate's hold is atomic only within the store that owns it. Several verifiers need one shared store, and offline proofs alone cannot enforce a cumulative cap.",
    ],
  },
];
