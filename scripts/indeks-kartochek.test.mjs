// Индекс карточек компаний (22.12.2026): в поиск идут только карточки со своим содержанием.
// Ошибка, которую ловим: до 22.12 в индекс шла карточка с хотя бы одним отзывом – 15 499 из 16 775 адресов карты сайта,
// и Google с 13.11 перестал держать сайт. Запуск: npm test (после npm run build проверяется и dist/sitemap.xml).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { INDEX_CARD, INDEX_OFF_CARD, TOP_INDEX } from '../src/lib/indeks-kartochek.mjs';

test('отзывы без места в топ-5 и без цен – не в индекс', () => {
  assert.equal(INDEX_CARD([{ place: 12, prices: [], reviews: 900 }]), false);
});

test('топ-5 хотя бы одного рейтинга – в индекс', () => {
  assert.equal(INDEX_CARD([{ place: 14, prices: [] }, { place: TOP_INDEX, prices: [] }]), true);
  assert.equal(INDEX_CARD([{ place: TOP_INDEX + 1, prices: [] }]), false);
});

test('цены с сайта или текст старой ниши – в индекс', () => {
  assert.equal(INDEX_CARD([{ place: 30, prices: [{ name: 'диагностика', from: 1000 }] }]), true);
  assert.equal(INDEX_CARD([{ place: 30, prices: [] }], true), true);
});

test('карточка вне рейтинга – никогда', () => {
  assert.equal(INDEX_OFF_CARD(), false);
});

const MAP = new URL('../dist/sitemap.xml', import.meta.url);
test('в карте сайта карточек компаний не больше 75 % адресов (до 22.12 было 92 %)', { skip: !fs.existsSync(MAP) && 'нет dist – сначала npm run build' }, () => {
  const xml = fs.readFileSync(MAP, 'utf8');
  const all = (xml.match(/<loc>/g) || []).length;
  const cards = (xml.match(/\/companies\//g) || []).length;
  assert.ok(all > 0, 'карта сайта пустая');
  assert.ok(cards / all <= 0.75, `карточек ${cards} из ${all} (${Math.round((cards / all) * 100)} %) – тонкие карточки снова идут в индекс`);
});
