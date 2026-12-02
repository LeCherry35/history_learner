import { useLang } from '../i18n';
import type { WikiLink } from '../types';

export default function WikiName({ name, link, title }: { name: string; link?: WikiLink; title?: string }) {
  const { lang, t } = useLang();
  if (!link) return <span title={title}>{name}</span>;
  return (
    <>
      <a href={link.url} target="_blank" rel="noopener noreferrer" title={title ?? t.wikiIn[link.lang]}>{name}</a>
      {link.lang !== lang && <sup className="wiki-lang">{link.lang}</sup>}
    </>
  );
}
