# Asbesttræning

Gratis statisk træningsside med multiple choice til håndværkere, der øver asbestarbejde.

Siden er ikke et officielt kursusbevis. Tjek altid gældende regler hos Arbejdstilsynet.

Forventet adresse, når GitHub Pages er slået til og ændringerne er merget til `main`:

https://zenkodanmark.github.io/asbest-traening/

## Hvad siden gør

- Forsiden forklarer prøven og har knappen **Start ny prøve**.
- En prøve er 20 spørgsmål, trukket tilfældigt fra `data/questions.json`.
- Svarmulighederne blandes for hvert spørgsmål.
- Nye prøver prioriterer spørgsmål, du ikke har haft i de seneste prøver. De brugte id'er gemmes i `localStorage` på enheden. Når der ikke er nok nye spørgsmål tilbage, starter listen forfra.
- Du svarer ét spørgsmål ad gangen, kan gå tilbage og kan ændre svar. Rigtigt og forkert vises først til sidst.
- Du består med mindst 16 rigtige ud af 20, altså højst 4 fejl. Det svarer til højst 20 procent fejl, rundet ned.
- Vil du træne ét emne, vælger du det på forsiden. Standard er alle emner blandet. Har emnet færre end 20 spørgsmål, bruger prøven dem alle og samme beståregel.
- Som standard er der ingen tidsgrænse. Du kan slå en tid på 30 minutter til.
- Der er ingen login, ingen cookies, ingen sporing og ingen backend.

## Kør den lokalt

Fetch og service workeren kræver en lokal webserver. Åbn ikke filen direkte i browseren.

```bash
python3 -m http.server 8080
```

Gå derefter til http://127.0.0.1:8080/

## Tilføj spørgsmål

Rediger kun `data/questions.json`. Behold de eksisterende spørgsmål, som de er, medmindre du bevidst retter en fejl.

Hvert spørgsmål er et objekt med disse felter:

| Felt | Betydning |
| --- | --- |
| `id` | Unikt id, for eksempel `q198` |
| `emne` | Emnenavn. Et nyt navn dukker selv op i filteret |
| `spørgsmål` | Selve spørgsmålet |
| `options` | Præcis 4 svartekster |
| `correct` | Index på det rigtige svar, fra 0 til 3, før siden blander rækkefølgen |
| `forklaring` | Kort forklaring, som vises i facit |
| `kilde` | Hvor svaret kommer fra |

Eksempel på et nyt spørgsmål, som du selv skal udfylde:

```json
{
  "id": "q198",
  "emne": "Materialekendskab",
  "spørgsmål": "Skriv spørgsmålet her",
  "options": ["Svar A", "Svar B", "Svar C", "Svar D"],
  "correct": 0,
  "forklaring": "Kort forklaring.",
  "kilde": "Kilde"
}
```

Der er ingen build. Commit og push til `main`. Workflowet `.github/workflows/pages.yml` udgiver repoets rod med GitHub Actions.

## Offline

`manifest.json` og `sw.js` gør siden installerbar og tilgængelig offline efter første besøg. Cachen hedder `asbest-traening-v1`. Når der er net, hentes filerne på ny, så en opdatering ikke bliver hængende. Bump cachenavnet i `sw.js`, hvis selve service workeren ændres.
