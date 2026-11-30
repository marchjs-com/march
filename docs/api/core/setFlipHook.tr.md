`setFlipHook(fn)`, `<For animate>`'in bir liste yeniden sıralandığında ya da satır eklendiğinde (taşıma ve giriş; çıkarılan satırlar hemen gider) satırları
canlandırmak için kullandığı fonksiyonu takar. `<For>`'un kendisinde animasyon kodu yoktur; böylece listeleri hiç
canlandırmayan uygulamalar bunu indirmez. `setFlipHook`'u neredeyse hiç kendin çağırmazsın: `installFlip()` (ya da
`import "march/motion/install"`) onu hazır FLIP animasyonuyla çağırır. Farklı bir animasyon motoru isteyenler için
açıktır.

## Ne zaman kullanılır

- `<For animate>`'in `march/motion`'daki yerine kendi animasyonunu kullanmasını istiyorsan.
- Liste animasyonunu yeniden kapatmak için: `setFlipHook(null)`.
- Standart animasyonu açmak için: `import "march/motion/install"` ya da `installFlip()`.

## Nasıl çalışır

FLIP; First, Last, Invert, Play demektir: satırları bulundukları yerde ölç, DOM'un değişmesine izin ver, yeniden ölç, sonra
her satırı eski yerinden yenisine canlandır. `<For>` takılı kancayı yalnızca `animate` prop'u verildiğinde çağırır ve şunları
iletir:

1. `elements`: satırların **yeni** sıradaki üst düzey DOM öğeleri.
2. `mutate`: gerçek DOM taşımasını yapan fonksiyon. **Kanca onu (tam bir kez) çağırmalıdır**; aksi hâlde ekrandaki liste
   değişmez. Çağırmadan önce ölç, çağırdıktan sonra canlandır.
3. `opts`: `animate` prop'unun değeri (`true` ya da seçenek nesnesi).

Kanca takılı değilse `animate`'in etkisi yoktur ve satırlar sadece taşınır. `animate`, ekleme ve takas için kullanılan hızlı
liste yollarını da kapatır, çünkü kancanın satır öğelerine ihtiyacı vardır.

Kanca tek ve geneldir. Yeniden ayarlamak öncekinin yerine geçer; `null` onu kaldırır.

## Parametreler

- `fn` (`(elements: Element[], mutate: () => void, opts: unknown) => void | null`): kanca ya da kaldırmak için `null`.

## Dönüş değeri

Yok (`void`).

## Örnek

```tsx
import { setFlipHook, For } from "march";

// a minimal hook: apply the change, then fade the rows in
setFlipHook((elements, mutate, opts) => {
  mutate();   // required: performs the move
  for (const el of elements) {
    el.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 180 });
  }
});

function Playlist(props: { songs: { id: number; title: string }[] }) {
  return <ul>
    <For each={props.songs} key="id" animate>
      {(song) => <li>{song().title}</li>}
    </For>
  </ul>;
}
```

## Sık yapılan hatalar

- `mutate()`'i çağırmamak: ekranda liste donar.
- `mutate()`'i iki kez çağırmak: satırlar iki kez taşınır (zararsız ama gereksiz).
- Kancayı liste çizildikten sonra ayarlayıp önceki güncellemelerin canlandırılmasını beklemek: sonraki değişiklikten
  itibaren geçerlidir.
- `<For>`'da `key` vermeden kullanmak: satırların kalıcı kimliği olmaz; anlamlı biçimde taşınamazlar.
