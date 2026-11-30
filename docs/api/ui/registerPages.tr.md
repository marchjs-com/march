`registerPages`, komut paletinin aradığı listeye sayfa ekler. Her sayfa küçük bir kayıttır (`id`, `title`, `href` ve isteğe
bağlı `group`, `keywords`, `icon`); biri Ctrl/⌘+K'ya basıp "fatu" yazınca palet kayıtlı sayfaları yazım hatasına
toleranslı eşleştirmeyle sıralar ve seçilenin `href`'ine gider.

## Ne zaman kullanılır

- `NavMenu` ya da `NavSidebar` kullanıyorsanız gerekmez: onlar kendi öğelerini (`href`'i olan her öğe) otomatik kaydeder;
  `palette={false}` verirseniz kaydetmezler.
- Menüde olmayan sayfalar (bir ayar alt sayfası, bir rapor, sekmenin arkasındaki sayfa) yine de paletten bulunabilsin
  isteniyorsa burada kaydedin.
- Yalnız bazı kullanıcılar için ya da yüklendikten sonra var olan sayfalar (sunucudan gelen proje listesi): listeyi
  verinizi izlesin diye bir erişimci olarak verin.
- Gezinmek yerine bir şey yapan eylemler: `run` fonksiyonu ya da `action()` nesnesi alan `registerCommands`.

## Nasıl çalışır

`registerPages(list)`, `list`'i ortak bir sinyaldeki listelere ekler ve onu geri kaldıran bir fonksiyon döndürür. `list` bir
dizi ya da dizi (veya `null` / `undefined`) döndüren bir fonksiyondur; fonksiyon paletin aramasında okunur, yani içinde
okuduğunuz sinyaller girdileri güncel tutar. Bir bileşen ya da etki içinde çağrılırsa liste, sahibi yok edilince
otomatik kaldırılır; kendi girdilerini kaydeden sayfa kendi kendine temizlenir. Erken kaldırmak için dönen fonksiyonu
çağırın; iki kez çağırmak zararsızdır. `pages()` tüm listeleri tek bir reaktif dizide birleştirir; palet onu okur.

Her `PageEntry`: `id` (kararlı, benzersiz), `title` (metin ya da fonksiyon; çeviriler dile uysun), `href` (gidilecek yer),
`group` (sonuçlarda bölüm başlığı), `keywords` (eşleşen ama görünmeyen ek sözcükler) ve `icon`.

## Parametreler

- `list` — `PageEntry[]` ya da `() => PageEntry[] | null | undefined`. `null` / `undefined` "sayfa yok" demektir.

## Dönüş değeri

Kaydı kaldıran `() => void` fonksiyonu.

## Örnek

```tsx
import { registerPages } from "march/ui";
import { t } from "march/i18n";

function BillingSection(props: { invoices: () => { id: string; number: string }[] }) {
  // static pages that are not in the menu
  registerPages([
    { id: "billing-plan", title: () => t`Plan and billing`, href: "/billing/plan", group: "Billing", keywords: "subscription upgrade" },
  ]);
  // a list that follows loaded data: the function re-reads props.invoices
  registerPages(() => props.invoices().map((i) => ({ id: `inv-${i.id}`, title: `Invoice ${i.number}`, href: `/billing/invoices/${i.id}`, group: "Invoices" })));
  return <h2>Billing</h2>;
}
```

## Sık yapılan hatalar

- Aynı `id`'yi iki kez kaydetmek: ikisi de listelenir. `id`'leri benzersiz tutun ya da yenisini eklemeden önce ilk
  listeyi kaldırın.
- Bir menünün öğelerini elle yeniden kaydetmek: NavMenu / NavSidebar zaten yaptı; palet kopyaları gösterir.
- Çok kez çizilen bir bileşende kayıt yapmak: her çizim bir kopya daha ekler (yalnızca o çizimin sahibi yok edilince
  temizlenir).
- `href` uygulamanın bir rotasıdır, fonksiyon değil; gezinme olmayan her şey için `run`'lı `registerCommands` kullanın.
