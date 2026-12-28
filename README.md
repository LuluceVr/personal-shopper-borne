# Borne « Conseiller Sensoriel & Personal Shopper »

Borne tactile de magasin (1280×800) hébergée sur Netlify, avec un catalogue Supabase (`pgvector`).

| Fichier | Rôle |
| --- | --- |
| `public/index.html`, `public/borne.js` | Écran de la borne : avatar, conseils, Test Express, bon de caisse, QR codes |
| `public/admin.html`, `public/admin.js`, `public/csv.js` | Administration du catalogue et imports CSV |
| `netlify/functions/chat.js` | Conseil IA, garde-fous et voix |
| `netlify/functions/suggestions.js` | Bande défilante : articles proches de l'envie touchée, du texte saisi ou des idées gardées |
| `netlify/functions/admin-products.js` | API d'administration, protégée par `ADMIN_PASSWORD` |
| `netlify/functions/inspirations.js` | Idées du Test Express |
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
