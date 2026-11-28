# TESTS — preuves et limites mesurées

Date : 28 nov 2026. Tout ce qui suit a été réellement exécuté, rien n'est affirmé sans mesure.

## 1. Choix du modèle (3 modèles open-source évalués)

Testés en local (onnxruntime 1.23.2 CPU, poids `model_quantized.onnx`) sur 5 images AI + 5 vraies photos + 1 contrôle synthétique :

| Modèle | Images AI (5) | Vraies photos (5) | Verdict |
|---|---|---|---|
| **SMOGY-Ai-images-detector** (ONNX) | **5/5 à 1.00** | 4/5 (~0.00), 1 faux positif à 1.00 | **CHOISI** |
| Deep-Fake-Detector-v2 (ONNX) | 0.59–0.84 | 0.54–0.74 | rejeté : ne sépare presque pas |
| deepfake_vs_real_image_detection (ONNX) | 2 erreurs franches | 1 erreur franche | rejeté : spécialisé visages |

Scores complets : `ai-checker-evidence/local_model_scores.json`.

Le site utilise les poids **4-bit (`model_q4.onnx`)** pour le navigateur (~60MB). Mêmes tests relancés avec ces poids exacts : scores identiques à ±0.01 (`ai-checker-evidence/q4_and_video_scores.json`).

## 2. Jeu de test

- AI : 4 images Civitai (Stable Diffusion/SDXL communautaires) + 1 portrait Flux (pollinations.ai)
- Réel : 5 photos Unsplash via picsum.photos (paysage, chien x2, morse, portrait femme)
- Contrôle : dégradé synthétique sans texture avec metadata "Stable Diffusion"
- Vidéos : fabriquées par ffmpeg (zoompan 3s) depuis une image AI et une vraie photo

## 3. Résultats mesurés

**Images (SMOGY, poids q4) :** 5/5 AI → 1.00. Réel → 0.00, 0.00, 0.0001, 0.0002 ; **faux positif : portrait réel → 1.00**. Synthétique → 1.00 (attendu). Soit **9/10 correct** sur ce set.

**Pipeline vidéo (3 frames comme le site) :** vidéo-AI → frames [1.00, 1.00, 1.00] ; vidéo-réelle → moyenne 0.02 (`q4_and_video_scores.json`).

**Test navigateur end-to-end réel** (Playwright + Chrome, transformers.js 4.3.2, WASM — pas de WebGPU en headless) : le site servi localement, fichiers uploadés via l'UI, modèle téléchargé par le navigateur :
- photo réelle → "Ghaliban 7a9i9i", 0% (captures 02)
- image AI → "Ghaliban AI", 100% (capture 03)
- vidéo AI → "Ghaliban AI", moyenne 100%, 3 frames affichées (capture 04)
- vidéo réelle → "Momken 7a9i9i", 20% (capture 05)
- portrait réel (le faux positif connu) → reproduit : 100% AI (capture 06)
- premier chargement + téléchargement du modèle (~60MB) : **12.3 s** ; ensuite instantané grâce au cache

Résultats : `ai-checker-evidence/browser_test_results.json` + captures 01–07 (dont interface mobile 390px).

## 4. Pas testé / limites

- **Déploiement Vercel non exécuté** (pas de compte). Site 100% statique sans build (preset "Other"), risque faible, mais à vérifier au premier deploy.
- **WebGPU non testé** (headless Chrome sans GPU) : le site sonde l'adapter d'abord et retombe sur WASM proprement (testé, c'est le chemin WASM qui a produit tous les résultats ci-dessus).
- iOS Safari non testé ; WASM y fonctionne mais le téléchargement de 60MB sur 4G peut être lent.
- Modèles générateurs sortis après l'entraînement du modèle : inconnus par définition.
- Le score baisse sur images très compressées/ré-encodées (non mesuré proprement).
- Licence du modèle : cc-by-nc-4.0 (non commercial).

## 5. Sources

- Model card + benchmarks officiels : https://huggingface.co/onnx-community/SMOGY-Ai-images-detector-ONNX (test split 98.2% ; hors domaine : DALL-E 90.8%, SD 87.5%, Flux 83.3%, Imagen 75.6%)
- transformers.js : https://huggingface.co/docs/transformers.js
- Limite body Vercel (4.5MB) vérifiée : https://vercel.com/docs/functions/limitations — sans importance ici : aucun upload serveur, tout est local.
