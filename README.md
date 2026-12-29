# Borne « Conseiller Sensoriel & Personal Shopper »

Borne tactile de magasin (1280×800) hébergée sur Netlify, avec un catalogue Supabase (`pgvector`).

| Fichier | Rôle |
| --- | --- |
| `public/index.html`, `public/borne.js`, `public/borne.css` | Écran de la borne : avatar, conseils, catalogue, composition d'un panier, Test Express, bon de caisse |
| `public/ornements.js`, `public/cadran.js` | Médaillons astrolabes et horloge du budget, en SVG |
| `public/qr.js` | QR codes aux couleurs du turban, avec le portrait du vendeur |
| `public/lettre.css` | Style des lettres emportées par QR code |
| `public/admin.html`, `public/admin.js`, `public/csv.js` | Administration du catalogue et imports CSV |
| `public/textes.js` | Textes de l'écran en français, anglais et espagnol (drapeaux) |
| `netlify/functions/chat.js` | Conseil IA, réaction aux gestes dans le panier, garde-fous et voix |
| `netlify/functions/fiche.js` | Texte improvisé de la fiche d'un article |
| `netlify/functions/suggestions.js` | Bande défilante : articles proches de l'envie touchée, du texte saisi ou des idées gardées |
| `netlify/functions/admin-products.js` | API d'administration, protégée par `ADMIN_PASSWORD` |
| `netlify/functions/inspirations.js` | Idées du Test Express |
| `netlify/functions/catalogue.js` | Navigation libre dans le stock : univers, marques, recherche, tri, pages. SQL seul, aucune IA |
| `netlify/functions/lettre.js`, `lettre-page.js`, `lettres-purge.js` | Lettres en ligne (`/s/<code>`) : écriture, affichage et effacement après 30 jours (Netlify Blobs) |
| `netlify/functions/ecoute.js` | Transcription de la demande dictée au micro |
| `netlify/lib/composition.js` | Panier de 2 à 4 articles composé entre 85 % et 100 % du budget |
| `netlify/lib/univers.js` | Rayons de la base regroupés en cinq univers |
| `netlify/lib/` | Accès Supabase et OpenAI, recherche dans le catalogue, consignes de l'IA, règles de sécurité |

## Remplir la base

Ouvrir `/admin`, puis « Importer un CSV » (UTF-8, virgules, guillemets doubles) :

- **Articles** : `sku_base, marque, modele, categorie, sens_associe, mode_stimulation, profil_et_age, niveau_experience, compatibilite_soin, prix_conseille_eur, description_courte, url_image` (et `stock`, facultatif)
- **Guides experts** : `titre, theme, contenu`
- **Inspirations** : `mode` (Solo, Duo ou Solo/Duo), `niveau` (1 à 5), `texte`

## Développement local

```bash
cp .env.example .env      # puis renseigner les 5 variables
netlify dev --offline-env
npm test
```
