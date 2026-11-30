`registerCommands(list)`, komut paletine (Ctrl+K "her yere git, her şeyi yap" kutusu) komut ekler. Her komut, kullanıcının
yazarak bulup Enter ile çalıştırabildiği başlıklı bir iştir: "New project", "Switch to dark theme", "Delete selected".
Bileşenler ekrandayken kendi komutlarını kaydedebilir; palet o anda kayıtlı olanları listeler.

## Ne zaman kullanılır

- Bir özelliği paletten erişilebilir yapmak: komutlarını özelliğin yaşadığı yerde kaydet.
- Yalnız bir sayfa ya da bileşen gösterilirken var olan komutlar: bileşenin içinde çağır; onunla birlikte kaldırılır.
- Aranabilir **sayfalar** (gezinme): kardeş fonksiyon `registerPages(list)`; `NavMenu` bunu öğeleri için yapar.
- Düğmelerde ve menülerde de göstereceğin, onayı ve yetki denetimi olan bir komut: bir kez `action()` tanımla ve eylem
  nesnesini listeye koy; palet onu her yerdeki gibi çalıştırır.
- Paletin kendisini göstermek: **CommandPalette** bileşeni.

## Nasıl çalışır

Modül düzeyinde ortak bir liste-listesi yaşar. `registerCommands` listeni ona ekler ve kaldıran bir fonksiyon döndürür.
Bir bileşenin içinde çağrılırsa liste, bileşen yok edilince otomatik kaldırılır; dışında dönen fonksiyonu kendin
çağırırsın. `list` bir dizi ya da bir **erişimci** (diziyi döndüren fonksiyon) olabilir; erişimci reaktif okunur, yani
komutlar sayfa yaşarken görünüp kaybolabilir ya da başlık değiştirebilir.

Her kayıt ya bir `action()` nesnesi ya da düz bir nesnedir:

- `id` ve `title` (metin ya da çevrilmiş, canlı başlık için fonksiyon);
- `run` — seçilince olacak iş; ya da gitmek için `href`;
- `group` — sonuçlarda bir başlık; `keywords` — eşleşecek ek sözcükler (yazım hatası toleransıyla aranır, bkz. `rank`);
- `icon`, `shortcut` (`"mod+shift+t"` gibi bir kombinasyon, etiket olarak gösterilir);
- `hidden` — bir boole ya da fonksiyon; gizli komut sunulmaz;
- `can` — yetki denetimi (bkz. `can`); kullanıcının kullanamadığı komutlar listeden çıkar.

## Parametreler

- `list` — komut dizisi ya da onu (ya da `null` / `undefined`) döndüren fonksiyon.

## Dönüş değeri

Listeyi kaydından çıkaran bir `() => void` fonksiyonu.

## Örnek

```tsx
import { registerCommands, setTheme, action } from "march/ui";

const clear = action("Clear completed", () => api.clearDone(), { confirm: "Remove all completed tasks?" });

function TasksPage() {
  let $selected: string | null = null;
  // removed automatically when the page is left
  registerCommands(() => [
    { id: "theme-dark", title: "Switch to dark theme", group: "Appearance", keywords: "night mode", run: () => setTheme("dark") },
    { id: "task-open", title: "Open selected task", group: "Tasks", hidden: $selected == null, run: () => open($selected!) },
    clear, // an action brings its own label, confirmation and permission
  ]);
  return <div>…</div>;
}
```

## Sık yapılan hatalar

- Bir olay işleyicisinde kaydetmek: sahip yoktur, komutlar sonsuza dek kalır. Dönen fonksiyonu sakla ve çağır ya da
  bileşen gövdesinde kaydet.
- İki komuta aynı `id`'yi vermek: palet onları ayıramaz; id'leri benzersiz tut.
- Sonradan değiştireceğin düz bir dizi geçmek: palet güncel listeyi okusun diye fonksiyon geç.
