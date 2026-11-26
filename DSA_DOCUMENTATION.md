# TECHIETROOP — DSA Engine Documentation, Viva Guide & Verification Checklist

## 1. Architectural Principle: Separation of Concerns

SQLite (`backend/database/techietroop.db`) is used strictly for persistent storage so that student accounts, profiles, accepted edges, pending requests, posts, likes, comments, notifications, opportunities, and activity timelines survive logouts and server restarts.

On application boot (`TroopEngine.initialize()` in `backend/engine.py`), all data is loaded into custom in-memory Python data structures inside `backend/core/`. Every graph traversal, shortest path, degree calculation, prefix search, feed merge, trending rank, queue dispatch, stack undo, and similarity recommendation executes strictly in Python memory—never via SQL `JOIN`/`LIKE` shortcuts or external graph libraries.

---

## 2. Data Structures & Algorithms Breakdown

### 2.1 Graph using Adjacency Lists (`backend/core/graph.py` — `StudentNetworkGraph`)
- **Purpose:** Represent the campus social network $G(V, E)$ where vertices are students, accepted connections are undirected edges, and pending requests are directed edges (`sender -> receiver`).
- **Why Selected:** Campus social graphs are sparse ($|E| \ll |V|^2$). Adjacency lists store only existing edges in $O(|V| + |E|)$ space instead of $O(|V|^2)$ required by an adjacency matrix, while offering $O(1)$ average neighbor iteration.
- **How Implemented:** Backed by our custom `HashMap` mapping each `user_id` to a `set` of connected neighbor IDs (`adj_list`), plus `pending_outgoing` (`set`) and `pending_incoming_queue` (`Queue`).
- **Application Usage:** Connection management, mutual connections (`neighbors(u) & neighbors(v)`), BFS traversals, Connection Universe, and connected cluster detection.
- **Complexity:**
  - Add/Remove Edge: $O(1)$ average
  - Check Connected: $O(1)$ average
  - Mutual Connections: $O(\min(\deg(u), \deg(v)))$
  - Space: $O(|V| + |E| + |P|)$
- **Example Execution:** Accepting `arjun.desai -> aarav.sharma` removes `arjun` from `aarav`'s incoming queue and adds `arjun` to `adj_list[aarav]` and `aarav` to `adj_list[arjun]`.
- **Edge Cases:** Self-edges (`u == v`) raise `ValueError`; duplicate edges are rejected; rejecting/cancelling deletes the directed edge without creating an undirected edge.

### 2.2 Breadth-First Search (`backend/core/bfs.py` — `bfs_levels`, `shortest_connection_chain`)
- **Purpose:** Compute degree of separation (1st, 2nd, 3rd degree) and one shortest connection chain between any two students.
- **Why Selected:** In an unweighted graph, BFS guarantees finding the minimum-hop shortest path on first discovery.
- **How Implemented:** Uses our custom FIFO `Queue` (`backend/core/queue.py`), a `distances` dictionary, and a `parents` predecessor map to reconstruct `[start, ..., target]`.
- **Application Usage:** Connection Universe concentric rings, profile shortest chain banner (`You → Diya → Priya → Vikram → Kabir`), and My Network Insights.
- **Complexity:** Time $O(|V| + |E|)$, Space $O(|V|)$.
- **Edge Cases:** Disconnected vertices return `connected: False, degree: None, path: []`; `start == target` returns degree `0`.

### 2.3 Hash Table with Separate Chaining (`backend/core/hash_table.py` — `HashMap`)
- **Purpose:** Instant $O(1)$ lookup of student profiles by `id` or `username`, plus inverted indices (`CollabIndex`) mapping skills, interests, categories, and roles to candidate student sets.
- **Why Selected:** Avoids $O(n)$ linear scans or repeated SQL queries during search, login, feed hydration, and Collab Matchmaker filtering.
- **How Implemented:** Array of linked-node buckets (`_HashNode`), Knuth multiplicative hash for integers, polynomial rolling hash (base 31) for strings, and automatic $2\times$ rehashing when load factor exceeds `0.75`.
- **Complexity:** Put / Get / Remove: $O(1)$ average, $O(n)$ worst-case; Space $O(n + m)$.
- **Edge Cases:** Dynamic resizing preserves all existing keys; handles case-insensitive usernames cleanly.

### 2.4 Prefix Trie (`backend/core/trie.py` — `StudentTrie`)
- **Purpose:** Provide instant prefix-based student search and autocomplete while typing.
- **Why Selected:** Searches complete in $O(P)$ time proportional only to the prefix length $P$, independent of total registered students.
- **How Implemented:** Each `TrieNode` stores `children` (`dict[char, TrieNode]`), `user_ids` reachable below that prefix, and `terminal_user_ids` for exact matches. Indexes full name, split name tokens (first/last name), and username.
- **Complexity:** Insert $O(L)$, Search $O(P + R)$ where $R$ is result limit; Space $O(\sum L)$.
- **Edge Cases:** Updating a student's name cleanly detaches stale tokens via `remove_student` before re-indexing.

### 2.5 Linked-Node FIFO Queue (`backend/core/queue.py` — `Queue`)
- **Purpose:** Maintain strict FIFO ordering for BFS traversal, incoming connection requests, notifications, and chronological activity timeline events.
- **Why Selected:** Python `list.pop(0)` takes $O(n)$ time due to element shifting; a head/tail linked Queue gives true $O(1)$ `enqueue` and `dequeue`.
- **Complexity:** Enqueue $O(1)$, Dequeue $O(1)$, Space $O(n)$.
- **Edge Cases:** `dequeue()` raises `IndexError` when empty; `remove_matching()` safely updates `_head` and `_tail` when cancelling/rejecting requests.

### 2.6 Binary Max-Heap (`backend/core/heap.py` — `MaxHeap`)
- **Purpose:** Merge time-ordered posts from accepted connections for the Home Feed (newest first) and rank trending technical ideas on Idea Radar.
- **Why Selected:** Extracts top-$K$ items in $O(K \log n)$ and builds heaps in $O(n)$ using bottom-up Floyd's heapify.
- **How Implemented:** Array-backed binary heap with `_sift_up`, `_sift_down`, `build_heap`, and `pop_top_k`. Uses a monotonic sequence tie-breaker so equal-priority items sort deterministically.
- **Complexity:** Push/Pop $O(\log n)$, Peek $O(1)$, Build $O(n)$, Space $O(n)$.

### 2.7 LIFO Stack (`backend/core/stack.py` — `Stack`)
- **Purpose:** Power Undo functionality (undoing connection removal, outgoing request, or post deletion) and Back Navigation history across views/profiles.
- **Complexity:** Push / Pop / Peek $O(1)$, Space $O(C)$ bounded capacity.
- **Edge Cases:** Deduplicates consecutive identical navigation entries; guards against popping empty stacks.

### 2.8 Recommendation Similarity Scoring (`backend/core/recommendations.py`)
- **Purpose:** Rank "People You May Know" and "Collab Matchmaker" candidates.
- **How Implemented:** Uses Jaccard neighborhood similarity $\frac{|N(u) \cap N(v)|}{|N(u) \cup N(v)|}$, Jaccard skill/interest overlap, project keyword overlap, and HashMap inverted indices, ranked via `MaxHeap`.

---

## 3. Requirement-by-Requirement Verification Checklist (Against Original Assignment PDF)

| Requirement | Python File | Function / Class | Data Structure / Algorithm | How to Test | Complexity |
|---|---|---|---|---|---|
| Unique username, password hashing, login/logout, persistence | `backend/authentication/auth.py`, `backend/routes/auth_routes.py` | `hash_password`, `verify_password`, `register`, `login` | PBKDF2-HMAC-SHA256 + `HashMap` + SQLite `sessions` | Sign up with duplicate username (rejected), register new account, log out, refresh & log back in | $O(1)$ lookup + fixed PBKDF2 work |
| Student profiles & editing | `backend/modules/profiles.py`, `backend/routes/network_routes.py` | `get_profile`, `update_own_profile` | `HashMap` (`users_by_id`, `users_by_username`) | Edit Skill Passport on `/profile`, restart server, verify persistence | $O(1)$ avg lookup |
| Accepted connections as undirected edges in adjacency list | `backend/core/graph.py` | `StudentNetworkGraph.add_undirected_edge`, `remove_undirected_edge` | Adjacency List (`HashMap` + `set`) | Accept request in My Network; verify symmetry on both profiles & Universe | $O(1)$ avg |
| Pending requests as directed edges + FIFO queue | `backend/core/graph.py`, `backend/core/connections.py` | `add_pending_edge`, `remove_pending_edge`, `reject_request`, `cancel_request` | Directed adjacency sets + `Queue` | Send, cancel, reject request; verify no undirected edge is created | $O(1)$ enqueue, $O(\deg)$ remove |
| Prevent self-edges & duplicates | `backend/core/graph.py` | `add_undirected_edge`, `add_pending_edge` | Graph invariant checks | Attempt self-request or duplicate request via API (returns 400) | $O(1)$ |
| Mutual connections | `backend/core/graph.py` | `mutual_connections` | Set intersection of adjacency lists | View any 2nd-degree profile or click node in Connection Universe | $O(\min(\deg(u), \deg(v)))$ |
| Degree of connection (1st, 2nd, 3rd) & shortest chain | `backend/core/bfs.py` | `bfs_levels`, `shortest_connection_chain`, `build_connection_universe` | BFS + `Queue` + parent map | Open Connection Universe, select target (e.g., Kabir from Aarav), verify chain | $O(\|V\| + \|E\|)$ |
| People You May Know similarity ranking | `backend/core/recommendations.py` | `recommend_people_you_may_know` | Jaccard coefficient + `MaxHeap` | Open People You May Know; inspect mutual count & match % | $O(\|V\| \log \|V\|)$ |
| Home feed merging connections' posts newest first | `backend/modules/posts.py` | `get_home_feed` | `MaxHeap` + Adjacency List neighbors | Publish post as connected friend; verify newest-first merge on Home Feed | $O(P \log P)$ |
| Trending posts (Idea Radar) | `backend/modules/posts.py` | `get_idea_radar` | `MaxHeap` priority score | Like & comment on a post; verify its score & rank rise in Idea Radar | $O(P \log P)$ |
| User lookup via hash table | `backend/core/hash_table.py`, `backend/modules/profiles.py` | `HashMap.get`, `get_profile` | Separate-chaining `HashMap` | Open any profile or check `/api/dsa/summary` load factor | $O(1)$ avg |
| Prefix-based search & autocomplete | `backend/core/trie.py`, `backend/modules/search.py` | `StudentTrie.search_prefix`, `search_students` | Prefix Trie + `HashMap` | Type `di` or `kulk` in TopBar search; verify instant suggestions | $O(P + R)$ |
| Undo & Back Navigation via Stack | `backend/core/stack.py`, `backend/core/connections.py`, `backend/modules/posts.py`, `backend/routes/social_routes.py` | `Stack`, `undo_connection_action`, `undo_delete_post`, `nav_push`, `nav_pop` | LIFO `Stack` | Delete a post & click Undo Delete; remove connection & click Undo; navigate profiles & click Back | $O(1)$ |
| Notifications, Image posts, Likes, Comments/Replies, Communities | `backend/modules/posts.py`, `backend/modules/notifications.py`, `backend/modules/communities.py` | `toggle_like`, `add_comment`, `push_notification`, `list_communities` | `Queue` (notifications) + BFS connected components (clusters) | Attach image to post, like, reply to comment, check bell badge, view clusters | $O(1)$ enqueue, $O(\|V\| + \|E\|)$ clusters |
