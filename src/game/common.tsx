import { useEffect, useState } from 'react';
import * as sfx from '../lib/sound';
import { Icon, Moon } from '../ui/art';

export function Cloud() {
  return (
    <div className="cloud" role="status">
      <Icon name="moon" size={20} /> The moon slipped behind a cloud… reconnecting
    </div>
  );
}

export function Gone({ code, kicked = false }: { code: string; kicked?: boolean }) {
  return (
    <main className="sky gone">
      <Moon phase={0.25} size={160} mood="dim" />
      <h1>{kicked ? 'You’ve left this table.' : 'No moon rose here.'}</h1>
      <p>{kicked ? 'The host removed this seat. You can still light a moon of your own.' : `We couldn’t find a room called ${code}. Check the four letters on the TV.`}</p>
      <a className="btn" href="/">
        Back to Moonlight
      </a>
    </main>
  );
}

export function MuteButton() {
  const [m, setM] = useState(sfx.isMuted());
  useEffect(() => sfx.onMute(() => setM(sfx.isMuted())) as () => void, []);
  return (
    <button className="iconbtn" onClick={() => sfx.setMuted(!m)} aria-label={m ? 'Unmute' : 'Mute'} title={m ? 'Unmute' : 'Mute'}>
      <Icon name={m ? 'mute' : 'sound'} size={20} />
    </button>
  );
}
