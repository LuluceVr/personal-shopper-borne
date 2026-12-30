# Borne « Conseiller Sensoriel & Personal Shopper »

Borne tactile de magasin (1280×800) hébergée sur Netlify, avec un catalogue Supabase (`pgvector`). L'identité de la boutique, ses règles et ses statistiques sont dans la base Netlify (Postgres).

| Fichier | Rôle |
| --- | --- |
| `public/index.html`, `public/borne.js`, `public/borne.css` | Écran de la borne : avatar, conseils, catalogue, composition d'un panier, Test Express, bon de caisse |
| `public/ornements.js`, `public/cadran.js` | Médaillons astrolabes et horloge du budget, en SVG |
| `public/qr.js` | QR codes aux couleurs du turban, avec le portrait du vendeur, ou l'emblème A²i pour la signature |
| `public/lettre.css` | Style des lettres emportées par QR code |
| `public/admin.html`, `public/admin.css`, `public/admin.js`, `public/csv.js` | Cockpit : session, onglets, catalogue et imports CSV |
| `public/admin-stats.js`, `public/admin-identite.js`, `public/admin-textes.js` | Onglets Pilotage, Identité et règles, Guides et Inspirations |
| `public/a2i.html`, `public/a2i.css`, `public/a2i.js` | Page vitrine du studio A²i et sa demande de démonstration (Netlify Forms, `demonstration-a2i`) |
| `public/a2i-textes.js`, `public/images/metiers/` | Textes de la page vitrine (français, anglais, espagnol) et portraits des essayages : `<métier>-<style>.webp`, plus une planche de vignettes par métier, dans l'ordre des textes |
| `public/textes.js` | Textes de l'écran en français, anglais et espagnol (drapeaux) |
| `netlify/functions/chat.js` | Conseil IA, réaction aux gestes dans le panier, garde-fous et voix |
| `netlify/functions/fiche.js` | Texte improvisé de la fiche d'un article |
| `netlify/functions/suggestions.js` | Bande défilante : articles proches de l'envie touchée, du texte saisi ou des idées gardées |
| `netlify/functions/admin-products.js`, `admin-pilotage.js`, `admin-textes.js` | API d'administration, protégées par `ADMIN_PASSWORD` |
| `netlify/functions/identite.js` | Ce que la borne affiche de la boutique : nom, coordonnées, accueil, univers, raccourcis |
| `netlify/functions/bilan.js` | Résumé anonyme d'une visite, fondu dans les compteurs du jour |
| `netlify/functions/inspirations.js` | Idées du Test Express |
| `netlify/functions/catalogue.js` | Navigation libre dans le stock : univers, marques, recherche, tri, pages. SQL seul, aucune IA |
| `netlify/functions/lettre.js`, `lettre-page.js`, `lettres-purge.js` | Lettres en ligne (`/s/<code>`) : écriture, affichage et effacement après 30 jours (Netlify Blobs) |
| `netlify/functions/ecoute.js` | Transcription de la demande dictée au micro |
| `netlify/lib/composition.js` | Panier de 2 à 4 articles composé entre 85 % et 100 % du budget |
| `netlify/lib/univers.js` | Rayons de la base regroupés en cinq univers, remplaçables dans l'administration |
| `netlify/lib/metier.js` | Identité et règles en vigueur. Un champ vide garde le réglage d'origine ; une base muette n'arrête pas la borne |
| `netlify/lib/statistiques.js` | Compteurs par jour : ni visite, ni heure, ni client |
| `db/schema.js`, `netlify/database/migrations/` | Tables `config_agent`, `regles_metier` et `statistiques` |
| `netlify/lib/` | Accès Supabase et OpenAI, recherche dans le catalogue, consignes de l'IA, règles de sécurité |

## Remplir la base

Ouvrir `/admin`, puis « Importer un CSV » (UTF-8, virgules, guillemets doubles) :

- **Articles** : `sku_base, marque, modele, categorie, sens_associe, mode_stimulation, profil_et_age, niveau_experience, compatibilite_soin, prix_conseille_eur, description_courte, url_image` (et `stock`, facultatif)
- **Guides experts** : `titre, theme, contenu`
- **Inspirations** : `mode` (Solo, Duo ou Solo/Duo), `niveau` (1 à 5), `texte`

## Règles métier

Seules les règles au statut `actif` sont transmises au conseiller. Une règle éphémère s'applique de `date_debut` à `date_fin` incluse (heure de Paris) ; son état est recalculé à chaque lecture, sans tâche planifiée. Les suggestions de l'IA sont toujours créées `en_attente_validation`. Les consignes de sécurité restent dans le code : une règle peut les compléter, pas les retirer.

## Développement local

```bash
cp .env.example .env      # puis renseigner les 5 variables
netlify db migrations apply   # base locale
netlify dev --offline-env
npm test
```

Après une modification de `db/schema.js` : `npx drizzle-kit generate --name <verbe_objet>`. Netlify applique la migration au déploiement.
