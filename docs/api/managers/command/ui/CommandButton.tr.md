`CommandButton`, kayıtlı bir komuta id'siyle bağlanmış bir `Button`'dır. Tıklama işleyicisini, yükleniyor göstergesini ya da
devre dışı mantığını yazmazsın: düğme komutu çalıştırır, komut çalışırken bir döner gösterge gösterir, komut şu an
çalışamıyorsa devre dışı olur ve kullanıcının çalıştırma izni yoksa kaybolur. Bir komutun ("doc.save") sunulduğu her
yerde aynı görünüp aynı davranması için kullan.

## Ne zaman kullanılır

- Zaten komut olan bir eylem için (`command({ id: "doc.save", ... })`) her yerleşimde bir düğme.
- Aynı eylem bir menüde, paletta ya da kısayolda da yaşıyorsa; başlığı, ikonu, kullanılabilirliği ve meşgul durumu tek
  yerde kalır.
- Bir sıra komut düğmesi için `CommandToolbar`. Menü girdisi için `commandItems()` ya da `commandMenuItem()`. Komut
  olmayan tek seferlik bir eylem için düz `Button` kullan.

## Nasıl çalışır

Düğme, `command` (id) ile komutu her değişimde kayıt defterinde arar; bu yüzden sonradan kaydedilen bir komut düğmeyi
ortaya çıkarır, aynı id ile değiştirilen komut devralır. Komut yoksa ya da kullanıcının `can` izni yoksa hiçbir şey
çizilmez (`null`).

Komutu izleyenler:

- Etiket: `props.children`, yoksa komutun başlığı (string ya da reaktif fonksiyon; çeviriyi komut yapar). `iconOnly` ile
  etiket çizilmez; başlık araç ipucu ve `aria-label` olur.
- İkon: komutun `icon`'u.
- `loading`: komut çalışırken (`busy()`) true. Komutun `concurrency: "parallel"` değeri yoksa meşgul komut aynı zamanda
  etkin sayılmaz; art arda tıklamalar üst üste binmez.
- `disabled`: komutun `enabled(...args)` değeri false ise (`when` false döndü ya da meşgul).
- Araç ipucu (`title`): başlık artı biçimlenmiş kısayol, örneğin `Save (Ctrl+S)`; `aria-keyshortcuts` kısayoldan atanır.
- Görünüm: `variant`, `danger` işaretli komutta varsayılan olarak `danger`, aksi halde Button'un kendi varsayılanıdır.

Tıklama `command.run(...args)` çalıştırır. Başarısız ya da reddedilen komut tıklamaya hata fırlatmaz; hatayı komut kendisi
bildirir.

## Prop'lar

- `command` (string, zorunlu): komut id'si.
- `args` (unknown[], varsayılan `[]`): komutun `run`'ına ve `when` ile etkinlik denetimlerine verilir.
- `variant` (`"primary" | "secondary" | "ghost" | "danger" | "dark"`): Button görünümü; varsayılan için yukarıya bak.
- `size` (`"sm" | "md" | "lg"`): Button boyutu, verilmezse Button'un varsayılanı.
- `iconOnly` (boolean): yalnız ikonu göster.
- `children`: görünen metin olarak komutun başlığının yerine geçer.

## Örnek

```tsx
import { command } from "march/managers/command";
import { CommandButton } from "march/managers/command/ui";

let $dirty = true;

command({
  id: "doc.save",
  title: "Save",
  shortcut: "mod+s",
  when: () => $dirty,                    // disabled while nothing changed
  run: async () => { await saveDocument(); $dirty = false; }, // spinner while this runs
});

function Header() {
  return (
    <div>
      <CommandButton command="doc.save" variant="primary" />
      <CommandButton command="doc.delete" args={[docId]} iconOnly />
    </div>
  );
}
```

## Erişilebilirlik ve klavye

Gerçek bir `<button>`'dır; Enter ve Space çalışır. Kısayol `aria-keyshortcuts` ile duyurulur ama düğme onu dinlemez:
kısayolların çalışması için `bindCommandKeys()`'i bir kez çağır. `iconOnly` kipinde başlık erişilebilir addır.

## Sık yapılan hatalar

- Yanlış id: düğme hiçbir şey çizmez ve hata gösterilmez. Düğme eksikse id'yi denetle.
- `bindCommandKeys()` olmadan kısayolun tetiklenmesini beklemek.
- Tıklama işleyicisi vermek: bunun yerine komutun `run`'ını kullan; `CommandButton`'ın kendi `on:click`'i yoktur.
