# AI wlla 7a9i9i? — AI Image/Video Detector

Site statique qui estime si une image ou une vidéo a été générée par IA ou est réelle.
**100% dans le navigateur** : les fichiers ne quittent jamais l'appareil de l'utilisateur.
Aucun serveur, aucune clé API, aucun coût.

## Comment ça marche

- Le modèle ONNX [SMOGY-Ai-images-detector](https://huggingface.co/onnx-community/SMOGY-Ai-images-detector-ONNX) (ViT, ~60MB en 4-bit) tourne localement via [transformers.js](https://huggingface.co/docs/transformers.js) (WebGPU si dispo, sinon WASM).
- Photo : classée directement.
- Vidéo : 3 frames extraites (25%, 50%, 75%) et classées, le verdict = moyenne.
- Résultat : score "AI" de 0 à 100% + verdict (Ghaliban AI / Momken AI / Machi more2d / Momken 7a9i9i / Ghaliban 7a9i9i).

## Déployer sur Vercel (gratuit, 2 minutes)

**Option A — via le dashboard :**
1. Mets ce dossier dans un repo GitHub.
2. Sur [vercel.com/new](https://vercel.com/new), importe le repo.
3. Framework Preset : **Other**. Aucun build command, aucune variable d'environnement.
4. Deploy. C'est en ligne.

**Option B — via CLI :**
```bash
npx vercel        # dans ce dossier, réponds aux questions, tout par défaut
```

## Tester en local

```bash
cd ce-dossier
python3 -m http.server 8000   # ou: npx serve
# ouvre http://localhost:8000
```
La première analyse télécharge le modèle (~60MB, une seule fois, ensuite il reste en cache navigateur).

## Précision mesurée (honnête)

Benchmarks officiels du modèle (voir la model card) :

| Évaluation | Accuracy |
|---|---|
| Test split | 98.2% |
| DALL-E (hors domaine) | 90.8% |
| Stable Diffusion (hors domaine) | 87.5% |
| Flux (hors domaine) | 83.3% |
| Imagen (hors domaine) | 75.6% |

Nos propres tests (détails dans `TESTS.md`, effectués le 28 nov 2026) :
- **5/5 images AI détectées** (score 1.00 chacune : 4x Stable Diffusion/SDXL de Civitai + 1x Flux)
- **4/5 vraies photos correctes** (score ~0.00) ; **1 faux positif** : un portrait photo réel très lisse a été classé AI à 1.00
- Vidéo générée depuis une image AI : frames [1.00, 1.00, 1.00]. Vidéo depuis vraie photo : moyenne 0.02

## Limites connues

- Détection **probabiliste**, jamais une preuve. Ne pas utiliser pour accuser quelqu'un.
- Faux positifs possibles sur portraits lisses/retouchés, images très compressées (WhatsApp), art numérique réel.
- Faux négatifs possibles sur générateurs récents inconnus du modèle, images AI retouchées/croppées, screenshots.
- Détecte "généré par AI", **pas** "modifié/photoshopé" (ce n'est pas un outil forensique).
- Vidéo : 3 frames seulement, pas l'audio ni la cohérence temporelle.
- Licence du modèle : **cc-by-nc-4.0 — usage non commercial uniquement**.

## Changer de modèle

Édite `MODEL_ID` et `AI_LABEL` en haut de `app.js` (n'importe quel modèle `image-classification` compatible transformers.js). 3 modèles ont été évalués, voir `TESTS.md` pour pourquoi celui-ci a été choisi.
