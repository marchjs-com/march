`Playlist`, bir müzik ya da podcast oynatıcısının kuyruğudur. Her satır kapağı, başlığı, sanatçıyı ve uzunluğu gösterir; çalan satırda hareketli ekolayzır çubukları ve A-B döngü işaretli ince bir ilerleme çizgisi vardır. Satırlar bir tutamacı sürükleyerek (ya da Alt ve oklarla) yeniden sıralanır, dokunmada kaydırarak ya da Delete ile kaldırılır (ardından bir Geri al bildirimi gelir).

## Ne zaman kullanılır

- Bir `AudioPlayer`, podcast uygulaması ya da video dizisinin "sıradaki" listesi.
- Karıştır, tekrar, uyku sayacı ya da çapraz geçiş denetimleri de gereken liste.
- Statik bir bağlantı listesi için düz bir liste kullanın; bu çalan bir kuyruktur.

## Nasıl çalışır

`march/av`'dan bir kuyruğu (ya da verdiğiniz `items` listesini) okur ve yazar. Üstbilgide karıştır, tekrar kapalı, tümü ya da tek, A-B döngüsü, aralıklı tekrar (her öğe ya da her altyazı satırı, n kez), uyku sayacı, çapraz geçiş ve boşluksuz çalma bulunur; `controls` hangilerinin görüneceğini seçer. Satırlar "Sıradaki" ve daralmış bir "Çalınan" bölümüne ayrılır; uzun bölümler sanallaştırılır, bin satır bile hızlı kalır. `itemTitle()` bir satırın başlığıdır (başlık ya da dosya adı). `row` ve `icons` bir satırı özelleştirir, `api` kodunuza yöntemler sunar.

## Prop'lar

- `queue`: Gösterilecek ve sürülecek sıra (march/av `queue()`).
- `player`: Oynatıcı: ilerleme çizgisi, ekolayzer, A-B döngüsü, uyku zamanlayıcısı, geçiş, boşluksuz, Enter ile çalma.
- `items`: Sıra yerine düz bir liste; `bind:items` sıralama ve kaldırmaları geri yazar.
- `index`: Düz listede çalan öğenin sırası; `bind:index`.
- `playing`: Oynatıcısız düz liste: güncel öğe çalıyor (ekolayzer oynar).
- `shuffle`: Düz listede karıştırma (`bind:shuffle`; sırada sıranınki).
- `repeat`: Düz listede tekrar kipi (`bind:repeat`; sırada sıranınki).
- `crossfade`: Geçiş süresi (sn), 0 = kapalı (`bind:crossfade`); sıra ve mediaPlayer() gerekir.
- `curve`: Geçişin biçimi: linear, equal-power (varsayılan), s-curve, exp (`bind:curve`).
- `gapless`: Boşluksuz çalma (`bind:gapless`; ikisi açıksa geçiş kazanır).
- `repeatEach`: Aralıklı tekrar: her öğe sonrakine geçmeden bu kadar çalar (1 = kapalı; `bind:repeatEach`).
- `cues`: "Her satır n×" için satırlar (altyazı / söz ipuçları; march/av repeatEach).
- `repeatCount`: Her satırın kaç kez çalacağı (1 = kapalı; `bind:repeatCount`).
- `repeatGap`: Satır tekrarları arasındaki duraklama (sn).
- `repeatOptions`: Aralıklı tekrar menüsünün seçenekleri (varsayılan 2, 3, 5).
- `sleepOptions`: Uyku zamanlayıcısı seçenekleri, dakika (varsayılan 5, 15, 30, 60; "parça bitince" hep var).
- `crossfadeOptions`: Geçiş seçenekleri, saniye (varsayılan 0, 3, 6, 12).
- `connect`: Sırayı oynatıcıya bağla (varsayılan true): biten → sonraki, tekrar, geçiş, boşluksuz. Oynatıcı zaten bağlıyorsa `false`.
- `controls`: Hangi başlık denetimleri görünür: true (varsayılan: çalışabilen her biri), false ya da bir liste.
- `sections`: "Sıradakiler" ve kapalı bir "Çalınanlar" bölümü (varsayılan true).
- `playedOpen`: "Çalınanlar" bölümü açık başlar.
- `virtualize`: Bundan uzun bir bölümü sanallaştır (varsayılan 200); `false` asla.
- `estimate`: Sanal listeler için satır yüksekliği tahmini (px, varsayılan 60).
- `follow`: Güncel satır değişince görünür alana kaydır (varsayılan true).
- `undo`: Kaldırmadan sonraki Geri al bildirimi (varsayılan true).
- `header`: Başlık: false, kendi düğümünüz ya da `(api) => node`.
- `actions`: Başlık satırının sonunda ek denetimler.
- `title`: Listenin başlığı (varsayılan "Sıra"); `false` çıkarır.
- `summary`: Sayı ve toplam süre satırı: false ya da `(sayı, saniye) => node`.
- `row`: Kendi satır içeriğiniz: `(item, ctx) => node` (sürükleme, tuşlar, kaydırma ve ilerleme çizgisi kalır).
- `cover`: Kapak küçüğü: true (varsayılan: kapaklı ya da baş harfli Avatar), false ya da `(item) => node`.
- `equalizer`: Çalan satırın ekolayzer çubukları: true (varsayılan), false ya da kendi düğümünüz.
- `progress`: Çalan satırın altındaki ince ilerleme çizgisi (varsayılan true).
- `tools`: Satır araçları: true (varsayılan: sürükleme tutamağı ve kaldır), false ya da liste ("drag", "remove").
- `swipe`: Dokunmatikte satırı yana kaydırarak kaldır (varsayılan true).
- `empty`: Liste boşken gösterilen: kendi düğümünüz ya da false (varsayılan: bir Empty durumu).
- `labels`: Kendi metinleriniz.
- `icons`: Kendi ikonlarınız.
- `motion`: false: sıralama kayması, ekolayzer hareketi, ikon dönüşü yok (azaltılmış hareket de aynısını yapar).
- `onPlay`: Bir satır çalınınca çağrılır (tıklama, Enter).
- `onRemove`: Bir satır kaldırılınca çağrılır.
- `onReorder`: Bir satır taşınınca çağrılır (items içindeki sıralar).
- `onReady`: Listenin tutamacını bir kez alır.
- `readonly`: Salt okunur: sıralama ve kaldırma yok.
- `disabled`: Hiçbir şeye basılamaz.
- `class`: Köke eklenen sınıflar.

## Örnek

```tsx
import { Playlist } from "march/player";

const items = [
  { src: "/media/a.mp3", title: "First", artist: "Band", duration: 215 },
  { src: "/media/b.mp3", title: "Second", artist: "Band", duration: 187 },
];

export const Queue = (p: { player: any }) => <Playlist player={p.player} items={items} />;
```

## Sık yapılan hatalar

- Farklı `items` ve kuyruk vermek: kuyruk verdiyseniz gerçeğin kaynağı odur.
- Kuyruk olmadan yeniden sıralama beklemek: yeniden sıralama bir kuyruğa yazar; `queue` verin.
- Geri al bildirimini gizleyip kaydırarak silmek: kaldırılan satırlar geri getirilemez.
