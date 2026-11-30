`staggerIn`, bir öğe kümesini hazır bir giriş efektiyle birbiri ardına içeri getirir. Öğeleri ve isteğe bağlı olarak
hangi girişin kullanılacağını ("rise", "pop", "flip" …), başlangıçları arasındaki zamanı ve dalganın nereden
başlayacağını verirsiniz. Bir sayfa ya da bölüm açılırken kart listesinin, karo ızgarasının ya da düğme satırının
canlı görünmesini sağlayan tek satırlık yoldur.

## Ne zaman kullanılır

- Zaten var olan ve bir dizi olarak birlikte girmesi gereken öğeler (sayfanın kartları, menü bağlantıları, arama
  sonuçları): **staggerIn**.
- Zamanla gelip giden öğeler (gelen kutusu, yapılacaklar listesi): ekleme, silme ve taşımayı canlandıran `animateList`.
- Kendi keyframe'lerinizle özel giriş: `animate(targets, frames, { stagger: stagger(…) })`.
- Kaydırınca görünüme giren tek öğe: `reveal`.

## Nasıl çalışır

`staggerIn`, ön ayarın (giriş yönündeki) keyframe'lerini seçer ve motorun `stagger` gecikmesiyle tüm hedeflerde
oynatır. Tüm ön ayarlar opaklığı 0'dan başlatır ve bir transform ekler: `fade` (yalnızca opaklık), `scale` (.85'ten),
`rise` (16 px aşağıdan, varsayılan), `slide` (satır başından 24 px, RTL'de aynalanır: ilk hedefin yönüne bakar), `pop`
(.4'ten) ve `flip` (-80 dereceden 3B dönüş). Yavaşlama `expo`'dur; `pop` (yay) ve `flip` (back) hariç.
`fill: "backwards"` ayarlıdır; öğeler gecikmeleri boyunca son hallerinde parlamak yerine gizli kalır. Animasyon
motorunu kullandığı için genel hız, duraklatma ve azaltılmış hareket geçerlidir (azaltılmış harekette animasyon anında
biter). `Playback` döndürür; `await p.finished` yapabilir, iptal edebilir ya da tersine çevirebilirsiniz.

## Parametreler

- `targets` — öğelerin dizi benzeri kümesi (`grid.children`, bir `NodeList`) ya da CSS seçici dizesi.
- `options.preset` — `"fade"`, `"scale"`, `"rise"` (varsayılan), `"slide"`, `"pop"` ya da `"flip"`.
- `options.each` — komşu öğelerin başlangıçları arasındaki ms, varsayılan 40.
- `options.from` — `"start"` (varsayılan), `"end"`, `"center"`, `"edges"` ya da bir dizin.
- `options.grid` — `[sütun, satır]`: gecikmeyi liste konumu yerine ızgaradaki uzaklığa göre verir.
- `options.duration` — öğe başına ms, varsayılan 520.

## Dönüş değeri

Tüm dizinin `Playback`'i.

## Örnek

```tsx
import { staggerIn } from "march/motion";

function Dashboard(props: { cards: { id: string; title: string }[] }) {
  // run once when the grid exists: cards pop in from the centre of a 3-column layout
  const enter = (grid: HTMLElement) => {
    staggerIn(grid.children, { preset: "pop", each: 50, from: "center", grid: [3, Math.ceil(props.cards.length / 3)] });
  };
  return (
    <section class="cards" use:enter>
      {props.cards.map((c) => <article class="card"><h3>{c.title}</h3></article>)}
    </section>
  );
}
```

## Sık yapılan hatalar

- Öğeler DOM'da değilken çağırmak: o anda kendisine verileni animasyonlar.
- Tepkisel bir listenin her güncellemesinde çalıştırmak: her değişim girişi yeniden oynatır; değişen listeler için
  `animateList` kullanın.
- Hareketin yukarıdan gelmesi gereken tasarımda `slide` seçmek: `rise` kullanın ya da `animate` ile kendi karelerinizi
  yazın.
