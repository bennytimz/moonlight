import { AdireBand, Icon, Moon, Motif } from '../ui/art';
import '../styles/pages.css';

const SOURCES = {
  alo: [
    ['“The Moral Value of Yorùbá Moonlight Tales”, Open Journal of Modern Linguistics (2014)', 'https://doi.org/10.4236/ojml.2014.44040'],
    ['Olabiyi Babalola Yai, “Some structural aspects of Yoruba àlọ́ àpamọ̀ (riddles)” — Smithsonian Libraries record', 'https://si.edu/object/siris_sil_601963'],
  ],
  ba: [
    ['Amadou Hampâté Bâ — Wikipedia', 'https://en.wikipedia.org/wiki/Amadou_Hamp%C3%A2t%C3%A9_B%C3%A2'],
    ['Amadou Hampâté Bâ — web dossier, African Studies Centre Leiden', 'https://ascleiden.nl/content/webdossiers/amadou-hampate-ba'],
  ],
  almond: [
    ['Risalamande — Wikipedia', 'https://en.wikipedia.org/wiki/Risalamande'],
    ['Yule and Christmas in Denmark — Wikipedia', 'https://en.wikipedia.org/wiki/Yule_and_Christmas_in_Denmark'],
  ],
  pakke: [
    ['Christmas traditions: The present game (Pakkeleg) — ScandiKitchen', 'https://www.scandikitchen.co.uk/pakkeleg/'],
    ['Christmas traditions only Danes would understand — Culture Trip', 'https://www.theculturetrip.com/articles/christmas-traditions-only-danes-would-understand'],
  ],
};

function Sources({ list }: { list: string[][] }) {
  return (
    <ul className="sources">
      {list.map(([t, u]) => (
        <li key={u}>
          <a href={u} target="_blank" rel="noreferrer">
            {t}
          </a>
        </li>
      ))}
    </ul>
  );
}

export default function Traditions() {
  return (
    <main className="sky info">
      <header className="info__head">
        <a href="/" className="info__home">
          <Moon phase={1} size={44} /> Moonlight
        </a>
        <p className="kicker">Credits &amp; sources</p>
        <h1>The traditions behind the night</h1>
        <p className="info__lede">Moonlight borrows the shape of three family traditions — one Yoruba, two Danish. We credit each one here, with sources, and we try never to claim more than they say.</p>
      </header>
      <AdireBand />

      <section className="trad">
        <Motif kind="rings" size={70} />
        <div>
          <p className="kicker">Yoruba · West Africa</p>
          <h2>Àlọ́ — stories under the moon</h2>
          <p>
            In Yoruba homes, evenings once belonged to the elders. Families gathered outside under the moonlight for <b>àlọ́</b>: riddles (<i>àlọ́ àpamọ̀</i>) and folktales (<i>àlọ́ àpagbè</i>). Riddles usually came first, to wake the listeners up. A teller opens with a call — <b>“Àlọ́ o!”</b> — and everyone answers <b>“Ààlọ̀!”</b>.
          </p>
          <p>Moonlight opens every night with that call and answer, and its riddle round is named for àlọ́. We do not invent “traditional” riddles: every riddle in the game is labelled either as one told the world over, or as an original written for Moonlight in the àlọ́ spirit.</p>
          <Sources list={SOURCES.alo} />
        </div>
      </section>

      <section className="trad trad--quote">
        <Icon name="book" size={60} />
        <div>
          <p className="kicker">Mali · 1960</p>
          <blockquote>“En Afrique, quand un vieillard meurt, c’est une bibliothèque qui brûle.”</blockquote>
          <p>
            “In Africa, when an old man dies, a library burns.” The Malian writer and ethnologist <b>Amadou Hampâté Bâ</b> argued for the preservation of Africa’s oral traditions in his 1960 address to UNESCO’s General Conference, where he spoke of each traditionalist’s death as the burning of a cultural treasure. The “library” wording above is the form in which his words became known around the world.
          </p>
          <Sources list={SOURCES.ba} />
        </div>
      </section>

      <section className="trad">
        <Motif kind="leaf" size={70} />
        <div>
          <p className="kicker">Denmark · Christmas Eve</p>
          <h2>The Hidden Almond</h2>
          <p>
            In Danish homes at Christmas, a whole almond is hidden in the <b>risalamande</b>, a cold rice pudding served with hot cherry sauce. Whoever finds it wins a small prize — the <i>mandelgave</i>, often a marzipan pig — and the finder may hide their discovery for as long as possible, so everyone else has to keep eating.
          </p>
          <p>In Moonlight, one phone secretly holds the almond each round. Its holder can play it to double their points, and the family tries to work out who it was.</p>
          <Sources list={SOURCES.almond} />
        </div>
      </section>

      <section className="trad">
        <Motif kind="sun" size={70} />
        <div>
          <p className="kicker">Denmark · julefrokost</p>
          <h2>Pakkeleg — “the present game”</h2>
          <p>
            A Danish Christmas party game. Everyone brings a small wrapped present. Players take turns rolling a die: a six lets you take a present from the pile. When the pile is empty, a timer is set, and now a six lets you <b>steal</b> a present from someone else. When time runs out, you keep what you hold. No two families play it quite the same way.
          </p>
          <p>Moonlight’s finale follows those two phases. Its parcels hold moments from the night, the dice are rolled on the server, and — our own twist — the timer is hidden until the gong. Players in last place and the young ones get extra dice, in the spirit of the gentle advantage families give children.</p>
          <Sources list={SOURCES.pakke} />
        </div>
      </section>

      <section className="trad trad--note">
        <Motif kind="dots" size={70} />
        <div>
          <h2>About the art</h2>
          <p>
            Moonlight’s look is inspired by <b>adire</b>, the indigo resist-dyed cloth of the Yoruba, famously from Abeokuta. Every pattern in the game — dots, rings, leaves, waves — is an original motif drawn for Moonlight in that spirit, not a copy of any traditional design.
          </p>
        </div>
      </section>

      <footer className="info__foot">
        <AdireBand tone="gold" />
        <a className="btn" href="/">
          <Icon name="moon" /> Light the Moon
        </a>
      </footer>
    </main>
  );
}
