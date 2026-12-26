"""RAG Lab's field of lanterns: which document each one is, and where it floats.

    git clone https://github.com/Shambels/rag_lab
    python3 tools/lanterns.py path/to/rag_lab [preview.png]   # src/documents.ts and the signature

Not a landmark and not Blender: numpy and scikit-learn. The search in that repository
sees 379 of the company's 393 files, and wrote a line or two in French about each part of
each of them (`data/contexts`), whatever language the file is in. That is what is compared
here, by the words in it: two documents about the same thing are near each other, and where
nothing is written about, there is open water.

It is not the map the search itself uses. Its vectors are in a database that is not in the
repository, and these are worked out again from the text. What is near what is real either way.

The last of it is bent: flattened to a disc, opened in the middle for the island, and pushed
apart until a board fits between any two.
"""
import json
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
from sklearn.decomposition import TruncatedSVD
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.manifold import TSNE
from sklearn.preprocessing import normalize

LAB = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent.parent / "src" / "documents.ts"
INNER, OUTER = 18.5, 49.0  # metres from the island's middle
APART = 2.0
STOP = """le la les de des du un une et en au aux a à dans pour par sur avec ce cette ces section document décrit
détaille présente que qui est sont ainsi elle il ses son sa leur entre se ou dont plus calorvia société entreprise
couvre concerne partie extrait passage tableau liste l d s n qu""".split()

parts = defaultdict(list)
for f in sorted((LAB / "data" / "contexts").glob("*.json")):
    j = json.loads(f.read_text())
    parts[j["document"]].append(j["context"])
docs = sorted(parts)
folders = sorted({d.split("/")[0] for d in docs})

text = [" ".join(sorted(set(parts[d]))) + " " + Path(d).stem.replace("_", " ") for d in docs]
words = TfidfVectorizer(sublinear_tf=True, min_df=2, max_df=0.4, ngram_range=(1, 2), stop_words=STOP,
                        strip_accents="unicode", token_pattern=r"(?u)\b[^\W\d_]{3,}\b").fit_transform(text)
v = normalize(TruncatedSVD(80, random_state=3).fit_transform(words))
p = TSNE(2, metric="cosine", perplexity=14, early_exaggeration=18, init="pca", random_state=3).fit_transform(v)

p -= p.mean(0)
r = np.hypot(*p.T)
a = np.arctan2(p[:, 1], p[:, 0])
r = np.minimum(r / np.quantile(r, 0.985), 1.0)
r = np.sqrt(INNER**2 + r**2 * (OUTER**2 - INNER**2))
# And a hair apart to begin with: a manual in three languages is one document to it.
q = np.c_[np.cos(a) * r, np.sin(a) * r] + np.random.default_rng(3).normal(0, 0.15, (len(docs), 2))
for _ in range(400):
    d = q[:, None] - q[None]
    m = np.hypot(d[..., 0], d[..., 1]) + np.eye(len(q)) * 99
    push = np.clip(APART - m, 0, None) / 2 / np.maximum(m, 1e-6)
    q += (d * push[..., None]).sum(1) * 0.6
    r = np.hypot(*q.T)
    q *= (np.clip(r, INNER, OUTER + 1) / r)[:, None]

# How much of who is near whom came through all that: of each one's ten nearest by meaning,
# how many are among its thirty nearest on the water.
near = np.argsort(-(v @ v.T), 1)[:, 1:11]
flat = np.argsort(((q[:, None] - q[None]) ** 2).sum(-1), 1)[:, 1:31]
kept = np.mean([len(set(near[i]) & set(flat[i])) / 10 for i in range(len(q))])
print(f"{len(docs)} documents, {len(folders)} folders; {kept:.0%} of each one's ten nearest are in its thirty")

rows = [[Path(d).stem.replace("_", " "), folders.index(d.split("/")[0]), round(float(x), 2), round(float(y), 2)] for d, (x, y) in zip(docs, q)]
line = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":"))
OUT.write_text("/** Written by `tools/lanterns.py`: the folders, and each document as its name, its folder, and\n"
               " *  where it floats, metres from the middle of RAG Lab's island. */\n"
               f"export const FOLDERS: string[] = {line([f[3:].replace('_', ' ') for f in folders])}\n"
               "export const DOCUMENTS: [name: string, folder: number, x: number, z: number][] = [\n"
               + "".join(f"  {line(r)},\n" for r in rows) + "]\n")

# And the index card's drawing of it (`rag-lab.svg`): every document a dot, and on hover the
# recall question asked: thirty light, ten hold a thread.
ask = next(i for i, d in enumerate(docs) if "Rapport 8D Aeris 12" in d)
at = q[ask] + (1.2, -0.8)
order = np.argsort(np.hypot(*(q - at).T))
S = 1.52
xy = lambda p: (108 + p[0] * S, 80 + p[1] * S)
dot = lambda p: "M{:.1f} {:.1f}h0".format(*xy(p))
hx, hy = xy(at)
SIG = Path(__file__).resolve().parent.parent / "src" / "content" / "projects" / "rag-lab.svg"
SIG.write_text(f"""<svg class="sig sig-rag" viewBox="0 0 216 160" xmlns="http://www.w3.org/2000/svg">
<!-- RAG Lab: its island in the world, from above, written by tools/lanterns.py. Every document
     is a dot, near what it is about. On hover the recall question is asked: thirty light, and
     ten of them hold a thread to whoever asked. -->
<style>
.sig-rag path {{ fill: none; stroke: #ffffff66; stroke-width: 2; stroke-linecap: round; }}
.sig-rag .isle {{ stroke-width: 1; stroke: #ffffff55; }}
.sig-rag .on {{ stroke: #ffc45a; stroke-width: 2.6; opacity: 0; }}
.sig-rag .thread {{ stroke: #ffc45a; stroke-width: .7; stroke-dasharray: 1; stroke-dashoffset: 1; }}
@keyframes sig-lit {{ to {{ opacity: .55; }} }}
@keyframes sig-held {{ to {{ opacity: 1; }} }}
@keyframes sig-thread {{ to {{ stroke-dashoffset: 0; }} }}
.entry:is(:hover, :focus-within) .sig-rag .found {{ animation: sig-lit .5s .1s both; }}
.entry:is(:hover, :focus-within) .sig-rag .kept {{ animation: sig-held .4s calc(.6s + var(--i) * 60ms) both; }}
.entry:is(:hover, :focus-within) .sig-rag .thread {{ animation: sig-thread .5s calc(.6s + var(--i) * 60ms) both; }}
</style>
<path d="{"".join(dot(p) for p in q)}"/>
<path class="isle" d="M{108 - 20:.0f} 80a20 19 0 1 0 40 0a20 19 0 1 0 -40 0"/>
<path class="on found" d="{"".join(dot(q[i]) for i in order[10:30])}"/>
{chr(10).join(f'<path class="on kept" style="--i:{k}" d="{dot(q[i])}"/><path class="thread" pathLength="1" style="--i:{k}" d="M{xy(q[i])[0]:.1f} {xy(q[i])[1]:.1f}L{hx:.1f} {hy:.1f}"/>' for k, i in enumerate(order[:10]))}
<path class="on kept" style="--i:0;stroke-width:4" d="M{hx:.1f} {hy:.1f}h0"/>
</svg>
""")
if len(sys.argv) > 2:
    import matplotlib; matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    plt.figure(figsize=(8, 8)); plt.scatter(*q.T, c=[r[1] for r in rows], cmap="tab20", s=18); plt.gca().set_aspect(1); plt.savefig(sys.argv[2], dpi=80)
