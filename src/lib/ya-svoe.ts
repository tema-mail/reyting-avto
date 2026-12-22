// «Что видно по данным города» (22.12.2026): своё содержание каждого рейтинга вместо общего шаблона ниши.
// Причина – тексты одной ниши в разных городах совпадали на 62–65 % (полный SEO-отчёт 22.12), Google держит сайт
// вне индекса. Всё – из данных съёма и Вордстата, без нейросети и без чисел руками; пустые пункты не показываем.
import type { NicheYa, YaRow } from './ya';
import { W_YA } from './formula-ya.mjs';
import { rt, otz } from './ya-tekst';
import { num, date, plural, score } from './format';

const SPROS = import.meta.glob('../data/spros/*.json', { eager: true, import: 'default' }) as Record<string, Record<string, Spros>>;
interface Spros { zapros: string; chastota: number; reyting: [string, number][] }
export const SPROS_DATA = 'декабрь 2026';

const PART: Record<keyof YaRow['parts'], string> = { rating: 'оценке', reviews: 'числу отзывов', fresh: 'свежести отзывов', open: 'открытости карточки' };
const FEAT: [string, string][] = [
  ['guarantee', 'гарантию на работы'],
  ['preliminary_registration', 'запись заранее'],
  ['payment_by_credit_card', 'оплату картой'],
  ['car_park', 'парковку'],
];
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
const feats = (r: YaRow) => new Set(r.branches[0]?.features || []);

const PART_N: Record<keyof YaRow['parts'], string> = { rating: 'оценка', reviews: 'число отзывов', fresh: 'свежесть отзывов', open: 'открытость карточки' };

/** Факт по части балла: x сильнее y. */
function fact(k: keyof YaRow['parts'], x: YaRow, y: YaRow): string {
  if (k === 'rating') return `${rt(x.rating)} против ${rt(y.rating)}`;
  if (k === 'reviews') return `${otz(x.reviews)} против ${num(y.reviews)}`;
  if (k === 'fresh') return `${num(x.recent)} ${plural(x.recent, ['новый отзыв', 'новых отзыва', 'новых отзывов'])} за год против ${num(y.recent)}`;
  const o = [x.site && !y.site && 'есть сайт', x.owner && !y.owner && 'карточку подтвердил владелец', x.good && !y.good && 'отметка «Хорошее место»', x.hours && !y.hours && 'указаны часы работы'].filter(Boolean);
  return o.length ? o.join(', ') : 'карточка заполнена полнее';
}

/** Почему a выше b: часть балла с наибольшим перевесом a и часть, где сильнее b. */
function why(a: YaRow, b: YaRow): string {
  const d = (Object.keys(W_YA) as (keyof typeof W_YA)[]).map((k) => [k, W_YA[k] * (a.parts[k] - b.parts[k])] as const);
  const plus = [...d].sort((x, y) => y[1] - x[1])[0];
  const minus = [...d].sort((x, y) => x[1] - y[1])[0];
  if (plus[1] < 0.002) return `${a.display} (${score(a.score)}) и ${b.display} (${score(b.score)}) почти вровень по всем частям балла – выбирайте по адресу и свежим отзывам.`;
  const back = minus[1] < -0.005 ? ` Зато у ${b.display} сильнее ${PART_N[minus[0]]}: ${fact(minus[0], b, a)}.` : '';
  return `${a.display} (${score(a.score)}) выше, чем ${b.display} (${score(b.score)}), прежде всего по ${PART[plus[0]]}: ${fact(plus[0], a, b)}.${back}`;
}

export interface Svoe { h2: string; items: string[]; spros: string | null }

export function svoe(n: NicheYa): Svoe {
  const C = n.city;
  const rows = n.rows.filter((r) => !r.partner);
  const items: string[] = [];
  // 1. порядок первой тройки
  if (rows.length >= 3) items.push(`**Почему такой порядок.** ${why(rows[0], rows[1])} ${why(rows[1], rows[2])}`);
  // 2. разброс
  const rMin = Math.min(...rows.map((r) => r.rating)), rMax = Math.max(...rows.map((r) => r.rating));
  const oMed = median(rows.map((r) => r.reviews));
  const small = rows.filter((r) => r.reviews < 50).length;
  items.push(`**Разброс.** Оценки ${n.who[2]} в рейтинге – от ${rt(rMin)} до ${rt(rMax)}, у половины не ниже ${rt(median(rows.map((r) => r.rating)))}. Отзывов – от ${num(Math.min(...rows.map((r) => r.reviews)))} до ${num(Math.max(...rows.map((r) => r.reviews)))}, медиана ${num(Math.round(oMed))}.${small ? ` У ${small} из ${rows.length} меньше 50 отзывов – там одна свежая история заметно двигает оценку, читайте последние отзывы.` : ''}`);
  // 3. давно без отзывов
  const stale = rows.filter((r) => r.days !== null && r.days > 90);
  if (stale.length) items.push(`**Давно без отзывов.** У ${stale.length} из ${rows.length} последний отзыв старше трёх месяцев${stale.length <= 3 ? ` (${stale.map((r) => `${r.display} – ${date(r.last!)}`).join(', ')})` : ''}. Перед визитом стоит позвонить и уточнить, что компания работает по адресу из карточки.`);
  // 4. районы
  const ray = new Map<string, number>();
  for (const r of rows) for (const x of new Set(r.branches.map((b) => b.rayon).filter(Boolean))) ray.set(x, (ray.get(x) || 0) + 1);
  const rs = [...ray.entries()].sort((a, b) => b[1] - a[1]);
  if (rs.length >= 3) items.push(`**По районам.** Больше всего ${n.who[2]} рейтинга – в районе «${rs[0][0]}» (${rs[0][1]}), затем «${rs[1][0]}» (${rs[1][1]}); меньше всего – «${rs[rs.length - 1][0]}» (${rs[rs.length - 1][1]}). Считаем по адресам всех филиалов.`);
  // 5. что указано в карточках
  const f = FEAT.map(([k, t]) => [t, rows.filter((r) => feats(r).has(k)).length] as const).filter(([, k]) => k > 0);
  if (f.length) {
    const top3 = rows.slice(0, 3).filter((r) => feats(r).has('guarantee')).map((r) => r.display);
    const list = f.map(([t, k]) => `${t} – у ${k} из ${rows.length}`).join(', ');
    items.push(`**Что указано в карточках Яндекса.** ${list[0].toUpperCase() + list.slice(1)}.${top3.length ? ` Из первой тройки гарантию отметили: ${top3.join(', ')}.` : rows.length >= 3 ? ' У первой тройки гарантии в карточке не указано – спросите о ней до работы.' : ''} Это отметки самих компаний, мы их не проверяли.`);
  }
  // 6. сети
  const nets = rows.filter((r) => r.branches.length > 1).sort((a, b) => b.branches.length - a.branches.length);
  if (nets.length) items.push(`**Сети.** ${nets.length === 1 ? 'Одна компания' : `${nets.length} ${plural(nets.length, ['компания', 'компании', 'компаний'])}`} с несколькими точками: ${nets.slice(0, 3).map((r) => `${r.display} – ${r.branches.length}`).join(', ')}. Балл считаем по главной точке, у филиалов оценка может отличаться.`);
  // 7. спрос
  const sp = SPROS[`../data/spros/${C.slug}.json`]?.[n.key];
  let spros: string | null = null;
  if (sp && sp.chastota > 0) {
    const rey = sp.reyting.filter(([, v]) => v >= 5).slice(0, 3);
    spros = `По Яндекс Вордстату (${SPROS_DATA}) запрос «${sp.zapros}» ${C.in} задают ${num(sp.chastota)} ${plural(sp.chastota, ['раз', 'раза', 'раз'])} в месяц${rey.length ? `; с выбором и отзывами – ${rey.map(([t, v]) => `«${t}» (${num(v)})`).join(', ')}` : ''}.`;
  }
  return { h2: `${n.t.crumb} ${C.in}: что видно по данным`, items, spros };
}


/** Вопросы-ответы по данным города – первыми в FAQ и в разметке FAQPage (общие вопросы ниши идут следом). */
export function svoeFaq(n: NicheYa): [string, string][] {
  const C = n.city;
  const R = `«${n.t.crumb} ${C.in}»`;
  const rows = n.rows.filter((r) => !r.partner);
  const out: [string, string][] = [];
  if (rows.length >= 3) {
    const [a, b, c] = rows;
    out.push([`Кто на первом месте в рейтинге ${R}?`, `${a.display} – ${score(a.score)} из 10: на Яндекс Картах ${rt(a.rating)} и ${otz(a.reviews)}${a.last ? `, последний отзыв – ${date(a.last)}` : ''}. Второе место – ${b.display} (${score(b.score)}), третье – ${c.display} (${score(c.score)}). Балл считаем по одной формуле для всех ${whoGen(n)}.`]);
  }
  const g = rows.slice(0, 20).filter((r) => feats(r).has('guarantee'));
  if (g.length) out.push([`У кого из рейтинга ${R} указана гарантия на работы?`, `Среди первых ${Math.min(20, rows.length)} мест гарантию отметили в карточке Яндекса ${g.length}: ${g.slice(0, 5).map((r) => `${r.display} (${r.place}-е место)`).join(', ')}${g.length > 5 ? ' и другие' : ''}. Срок и условия гарантии уточняйте до начала работ – это отметка самой компании.`]);
  const d = rows.filter((r) => r.allDay);
  if (d.length) out.push([`Кто из рейтинга ${R} работает круглосуточно?`, `По карточкам Яндекса круглосуточно ${d.length === 1 ? 'работает' : 'работают'} ${d.slice(0, 5).map((r) => `${r.display} (${r.place}-е место, ${rt(r.rating)})`).join(', ')}${d.length > 5 ? ` и ещё ${d.length - 5}` : ''}. Ночью лучше позвонить заранее: часы в карточке компания меняет сама.`]);
  const p = rows.filter((r) => r.priceFrom !== null && r.prices.length).sort((x, y) => x.place - y.place);
  if (p.length >= 3) {
    const lo = [...p].sort((x, y) => x.priceFrom! - y.priceFrom!)[0];
    out.push([`Сколько стоят услуги – ${n.t.crumb.toLowerCase()} ${C.in}?`, `Цены опубликовали на сайте ${p.length} из ${rows.length}. ${p.slice(0, 3).map((r) => `${r.display}: ${cena(r.prices[0].name)} – от ${num(r.prices[0].from)} ₽`).join('; ')}. Самая низкая цена «от» – у ${lo.display} (${num(lo.priceFrom!)} ₽). Цены с сайтов компаний на дату съёма, в балл не входят.`]);
  }
  return out;
}
const whoGen = (n: NicheYa) => n.who[2];

/** Название услуги из прайса: без хвоста с незакрытой скобкой («regular (повседневная мойка» → «regular»). */
const cena = (x: string) => (x.split('(').length > x.split(')').length ? x.slice(0, x.lastIndexOf('(')).trim() : x).toLowerCase();
