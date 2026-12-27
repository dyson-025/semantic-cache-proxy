
import type { CacheEvaluationCase } from "./types.js";

export const evaluationDataset: CacheEvaluationCase[] = [
  // ==========================================
  // 1. EXACT MATCHES (10)
  // ==========================================

  ...[
    "Explain how binary search works.",
    "What is a database index?",
    "Explain the TCP three-way handshake.",
    "What is a process in an operating system?",
    "Explain how a hash table works.",
    "What is database normalization?",
    "Explain the producer-consumer problem.",
    "What is a deadlock in operating systems?",
    "Explain how DNS resolution works.",
    "What is a load balancer?"
  ].map((prompt, index) => ({
    id: `EX-${String(index + 1).padStart(3, "0")}`,
    category: "exact" as const,
    referencePrompt: prompt,
    incomingPrompt: prompt,
    expectedDecision: "hit" as const,
    reason: "The incoming prompt is identical to the reference prompt."
  })),

  // ==========================================
  // 2. GENUINE PARAPHRASES (15)
  // ==========================================

  {
    id: "PAR-001",
    category: "paraphrase",
    referencePrompt: "Explain how a database write-ahead log works.",
    incomingPrompt: "How does transaction logging help a database recover after a crash?",
    expectedDecision: "hit",
    reason: "Both ask about WAL and database recovery."
  },
  {
    id: "PAR-002",
    category: "paraphrase",
    referencePrompt: "Explain how binary search works.",
    incomingPrompt: "How can we efficiently find an element in a sorted array by repeatedly dividing the search space?",
    expectedDecision: "hit",
    reason: "Both describe the binary search algorithm."
  },
  {
    id: "PAR-003",
    category: "paraphrase",
    referencePrompt: "What is the TCP three-way handshake?",
    incomingPrompt: "How do a client and server establish a TCP connection?",
    expectedDecision: "hit",
    reason: "Both ask about TCP connection establishment."
  },
  {
    id: "PAR-004",
    category: "paraphrase",
    referencePrompt: "Explain database normalization.",
    incomingPrompt: "Why do relational databases organize tables to reduce redundant data?",
    expectedDecision: "hit",
    reason: "Both concern normalization and redundancy reduction."
  },
  {
    id: "PAR-005",
    category: "paraphrase",
    referencePrompt: "What is a deadlock in an operating system?",
    incomingPrompt: "Explain the situation where processes wait forever for resources held by one another.",
    expectedDecision: "hit",
    reason: "Both describe operating system deadlocks."
  },
  {
    id: "PAR-006",
    category: "paraphrase",
    referencePrompt: "How does DNS resolution work?",
    incomingPrompt: "Describe how a domain name is translated into an IP address.",
    expectedDecision: "hit",
    reason: "Both concern domain name resolution."
  },
  {
    id: "PAR-007",
    category: "paraphrase",
    referencePrompt: "Explain how a hash table works.",
    incomingPrompt: "How are key-value pairs stored and retrieved using a hash function?",
    expectedDecision: "hit",
    reason: "Both describe hash table operations."
  },
  {
    id: "PAR-008",
    category: "paraphrase",
    referencePrompt: "What is a process in an operating system?",
    incomingPrompt: "Explain what happens when a program is running as an independent execution unit.",
    expectedDecision: "miss",
    reason: "The incoming prompt asks about program execution behaviour, which may require details beyond a basic process definition."
  },
  {
    id: "PAR-009",
    category: "paraphrase",
    referencePrompt: "Explain the producer-consumer problem.",
    incomingPrompt: "How do concurrent producers and consumers safely share a bounded buffer?",
    expectedDecision: "hit",
    reason: "Both concern the classic synchronization problem."
  },
  {
    id: "PAR-010",
    category: "paraphrase",
    referencePrompt: "What is a load balancer?",
    incomingPrompt: "How does a system distribute incoming requests across multiple servers?",
    expectedDecision: "hit",
    reason: "Both concern load balancing."
  },
  {
    id: "PAR-011",
    category: "paraphrase",
    referencePrompt: "Explain how Redis caching works.",
    incomingPrompt: "How can an in-memory data store speed up repeated application requests?",
    expectedDecision: "miss",
    reason: "The incoming prompt asks about the general behaviour of an in-memory data store, not specifically how Redis caching works."
  },
  {
    id: "PAR-012",
    category: "paraphrase",
    referencePrompt: "What is an index in PostgreSQL?",
    incomingPrompt: "How does a database index make data lookup faster?",
    expectedDecision: "hit",
    reason: "Both ask about database indexing."
  },
  {
    id: "PAR-013",
    category: "paraphrase",
    referencePrompt: "Explain the difference between HTTP and HTTPS.",
    incomingPrompt: "Why is HTTPS more secure than ordinary HTTP communication?",
    expectedDecision: "miss",
    reason: "The incoming prompt specifically asks for the security rationale, while the reference prompt asks for a broader comparison of HTTP and HTTPS."
  },
  {
    id: "PAR-014",
    category: "paraphrase",
    referencePrompt: "What is a database transaction?",
    incomingPrompt: "Explain how a group of database operations is treated as one logical unit of work.",
    expectedDecision: "hit",
    reason: "Both concern database transactions."
  },
  {
    id: "PAR-015",
    category: "paraphrase",
    referencePrompt: "Explain how garbage collection works.",
    incomingPrompt: "How does a runtime identify and reclaim memory that is no longer being used?",
    expectedDecision: "hit",
    reason: "Both concern automatic memory reclamation."
  },

  // ==========================================
  // 3. RELATED BUT DIFFERENT (15)
  // ==========================================

  {
    id: "REL-001",
    category: "related_different",
    referencePrompt: "Explain quicksort and its time complexity.",
    incomingPrompt: "Explain mergesort and its time complexity.",
    expectedDecision: "miss",
    reason: "Different sorting algorithms require different explanations."
  },
  {
    id: "REL-002",
    category: "related_different",
    referencePrompt: "Explain how TCP works.",
    incomingPrompt: "Explain how UDP works.",
    expectedDecision: "miss",
    reason: "TCP and UDP have different transport semantics."
  },
  {
    id: "REL-003",
    category: "related_different",
    referencePrompt: "Explain database normalization.",
    incomingPrompt: "Explain database denormalization and when it is useful.",
    expectedDecision: "miss",
    reason: "Normalization and denormalization have different goals."
  },
  {
    id: "REL-004",
    category: "related_different",
    referencePrompt: "Explain process scheduling in operating systems.",
    incomingPrompt: "Explain deadlock prevention in operating systems.",
    expectedDecision: "miss",
    reason: "Both are OS topics but address different problems."
  },
  {
    id: "REL-005",
    category: "related_different",
    referencePrompt: "Explain authentication in web applications.",
    incomingPrompt: "Explain authorization in web applications.",
    expectedDecision: "miss",
    reason: "Identity verification differs from permission checking."
  },
  {
    id: "REL-006",
    category: "related_different",
    referencePrompt: "Explain SQL DELETE.",
    incomingPrompt: "Explain SQL DROP.",
    expectedDecision: "miss",
    reason: "DELETE removes rows while DROP removes database objects."
  },
  {
    id: "REL-007",
    category: "related_different",
    referencePrompt: "Explain Redis persistence using RDB snapshots.",
    incomingPrompt: "Explain Redis persistence using AOF logs.",
    expectedDecision: "miss",
    reason: "RDB and AOF use different persistence mechanisms."
  },
  {
    id: "REL-008",
    category: "related_different",
    referencePrompt: "Explain optimistic locking in databases.",
    incomingPrompt: "Explain pessimistic locking in databases.",
    expectedDecision: "miss",
    reason: "The concurrency control strategies differ."
  },
  {
    id: "REL-009",
    category: "related_different",
    referencePrompt: "Explain vertical database scaling.",
    incomingPrompt: "Explain horizontal database scaling.",
    expectedDecision: "miss",
    reason: "Scaling strategies are materially different."
  },
  {
    id: "REL-010",
    category: "related_different",
    referencePrompt: "Explain symmetric encryption.",
    incomingPrompt: "Explain asymmetric encryption.",
    expectedDecision: "miss",
    reason: "The key management and encryption models differ."
  },
  {
    id: "REL-011",
    category: "related_different",
    referencePrompt: "Explain CPU branch prediction.",
    incomingPrompt: "Explain database write-ahead logging.",
    expectedDecision: "miss",
    reason: "The topics are unrelated despite possible embedding overlap."
  },
  {
    id: "REL-012",
    category: "related_different",
    referencePrompt: "Explain clustered indexes.",
    incomingPrompt: "Explain non-clustered indexes.",
    expectedDecision: "miss",
    reason: "These index structures have different storage behaviour."
  },
  {
    id: "REL-013",
    category: "related_different",
    referencePrompt: "Explain breadth-first search.",
    incomingPrompt: "Explain depth-first search.",
    expectedDecision: "miss",
    reason: "The graph traversal strategies differ."
  },
  {
    id: "REL-014",
    category: "related_different",
    referencePrompt: "Explain SQL INNER JOIN.",
    incomingPrompt: "Explain SQL LEFT JOIN.",
    expectedDecision: "miss",
    reason: "The result sets differ when there are unmatched rows."
  },
  {
    id: "REL-015",
    category: "related_different",
    referencePrompt: "Explain mutex locks in concurrent programming.",
    incomingPrompt: "Explain semaphores in concurrent programming.",
    expectedDecision: "miss",
    reason: "Both synchronize concurrency but have different semantics."
  },

  // ==========================================
  // 4. UNRELATED (10)
  // ==========================================

  {
    id: "UNR-001",
    category: "unrelated",
    referencePrompt: "Explain how a database index works.",
    incomingPrompt: "How does photosynthesis convert sunlight into chemical energy?",
    expectedDecision: "miss",
    reason: "Database indexing and plant biology are unrelated."
  },
  {
    id: "UNR-002",
    category: "unrelated",
    referencePrompt: "Explain TCP congestion control.",
    incomingPrompt: "How do black holes affect nearby stars?",
    expectedDecision: "miss",
    reason: "Networking and astrophysics are unrelated."
  },
  {
    id: "UNR-003",
    category: "unrelated",
    referencePrompt: "Explain binary search.",
    incomingPrompt: "What are the health benefits of eating mangoes?",
    expectedDecision: "miss",
    reason: "Algorithms and nutrition are unrelated."
  },
  {
    id: "UNR-004",
    category: "unrelated",
    referencePrompt: "Explain operating system memory management.",
    incomingPrompt: "How is a country's gross domestic product calculated?",
    expectedDecision: "miss",
    reason: "Memory management and macroeconomics are unrelated."
  },
  {
    id: "UNR-005",
    category: "unrelated",
    referencePrompt: "Explain database transactions.",
    incomingPrompt: "How do earthquakes occur along tectonic plate boundaries?",
    expectedDecision: "miss",
    reason: "Database systems and geology are unrelated."
  },
  {
    id: "UNR-006",
    category: "unrelated",
    referencePrompt: "Explain how a load balancer works.",
    incomingPrompt: "What are the basic rules of chess?",
    expectedDecision: "miss",
    reason: "Infrastructure and board games are unrelated."
  },
  {
    id: "UNR-007",
    category: "unrelated",
    referencePrompt: "Explain hash tables.",
    incomingPrompt: "How do musicians construct a major scale?",
    expectedDecision: "miss",
    reason: "Data structures and music theory are unrelated."
  },
  {
    id: "UNR-008",
    category: "unrelated",
    referencePrompt: "Explain the TCP handshake.",
    incomingPrompt: "Why do ocean tides rise and fall?",
    expectedDecision: "miss",
    reason: "Networking and oceanography are unrelated."
  },
  {
    id: "UNR-009",
    category: "unrelated",
    referencePrompt: "Explain garbage collection in programming.",
    incomingPrompt: "How are different types of clouds formed in the atmosphere?",
    expectedDecision: "miss",
    reason: "Memory management and meteorology are unrelated."
  },
  {
    id: "UNR-010",
    category: "unrelated",
    referencePrompt: "Explain SQL joins.",
    incomingPrompt: "How does the human digestive system process food?",
    expectedDecision: "miss",
    reason: "Relational databases and human biology are unrelated."
  }
];
