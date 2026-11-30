`Dropdown`, **istediğin her türlü** içeriği gösteren yüzen bir panel açan düğmedir: küçük bir filtre formu, sütun
seçici, tarih aralığı, renk paleti, "Bu nedir?" açıklaması. `Menu` ile aynı tetikleyiciyi kullanır (aynı `label`,
`icon`, `trigger`, `variant`, `size`, `placement` prop'larıyla bir `Button` ya da `IconButton`); ama panel menü
girdilerinden oluşan bir liste değil, pencere benzeri bir açılır paneldir; içinde alanlar, düğmeler ve metin olabilir.

## Ne zaman kullanılır

- Komut listesi olmayan, bir düğmenin yanında gösterilen içerik: **Dropdown**.
- Komut ya da bağlantı listesi: **Menu** (menü rolleri, ok tuşu gezinmesi, onay işaretleri, eylemler).
- Başlık çubuğu, kapatma düğmesi ve alt bölümü olan ya da herhangi bir elementten açılan panel: Dropdown'ın üzerine
  kurulduğu **Popover**.
- Üzerine gelince ya da odakta kısa bir ipucu: **Tooltip** (ya da `m:tip`).
- Kullanıcının tüm dikkatini ya da çok yer isteyen içerik: **Dialog** / **Drawer**.

## Nasıl çalışır

Dropdown iki düğüm döndürür: tetikleyici ve panel bölgesi. Tek bir sinyal tutar: "açık".

- Tetikleyici `aria-haspopup="dialog"`, `aria-expanded` ve panele işaret eden `aria-controls` taşır. Tıklama açar;
  ikinci tıklama kapatır. Tetikleyicide ↓ / ↑ özel bir şey yapmaz (o Menu'nün davranışıdır).
- Panel, `label` ile adlandırılan, tetikleyiciye göre yerleşen (`placement`, varsayılan `bottom-start`, yer yoksa ters
  yöne geçer), yüzen katmandaki `role="dialog"`'lu bir `PopoverPanel`'dir. Escape kapatır ve odağı tetikleyiciye
  döndürür; dışarıya basmak kapatır.
- İçerik **panel her açıldığında** oluşturulur, kapanınca kaldırılır; alanlar her açılışta sıfırdan başlar, içerdeki
  etkiler kapanınca temizlenir. Korunmasını istediğin değerleri Dropdown'ın dışındaki sinyallerde tut.
- `children` parametreli bir fonksiyon olabilir: `close(refocus?)` alır. "Bitti" ya da "Uygula" düğmesinden `close()`
  çağır; `close(true)` odağı da tetikleyiciye geri taşır.
- Açılınca odak panele taşınır: `data-autofocus` işaretli öğeye, yoksa ilk odaklanabilir öğeye, o da yoksa panelin
  kendisine (`tabindex="-1"`). Kullanıcının yazacağı alanı `data-autofocus` ile işaretle.

## Prop'lar

- `children` — panel içeriği ya da `(close) => içerik`.
- `label` — tetikleyici metni; tetikleyicinin ve panelin erişilebilir adı (metin ya da erişimci).
- `icon` — yalnız ikonlu bir tetikleyici (`IconButton`) çizer; `label` onun adı olur.
- `trigger` — tetikleyicinin kendi içeriğin (bir düğüm ya da metin olarak kullanılan bir string).
- `variant` / `size` — tetikleyicinin Button görünümü (varsayılan `secondary`) ve boyutu (`sm`, varsayılan `md`, `lg`).
- `disabled` — tetikleyiciye basılamaz (boolean ya da erişimci).
- `placement` — panelin açıldığı yer: `"bottom-start"` (varsayılan), `"bottom-end"`, `"top-start"`… Yer yoksa ters
  yöne geçer.
- `class` — tetikleyicinin sınıfları. `panelClass` — panelin sınıfı (`m-dropdown`'a eklenir); genişlik ya da iç boşluk
  için.

## Örnek

```tsx
import { For } from "march";
import { Dropdown, Button, Chip } from "march/ui";
import { filter } from "march/icons";

function StatusFilter(props: { statuses: string[]; apply: (picked: string[]) => void }) {
  let $picked: string[] = [];
  const flip = (s: string) => { $picked = $picked.includes(s) ? $picked.filter((x) => x !== s) : [...$picked, s]; };
  return <Dropdown label="Filter" trigger={<>Filter ({$picked.length})</>} panelClass="filter-panel">
    {(close: (refocus?: boolean) => void) => <div class="filter-body">
      {/* state lives outside the panel, so it survives closing */}
      <For each={props.statuses}>{(s) => <Chip selected={$picked.includes(s())} onClick={() => flip(s())}>{s()}</Chip>}</For>
      <Button variant="primary" size="sm" icon={filter} on:click={() => { props.apply($picked); close(true); }}>
        Apply
      </Button>
    </div>}
  </Dropdown>;
}
```

## Erişilebilirlik ve klavye

Tetikleyici `aria-haspopup="dialog"` ve `aria-expanded` taşıyan yerel bir düğmedir; Enter ve Space açar. Panel adı
etiket olan bir `role="dialog"`'dur. Escape kapatır ve odağı tetikleyiciye döndürür; kendi düğmendeki `close(true)` da
aynısını yapar. Açılış odağı paneldeki ilk odaklanabilir öğeye (ya da `data-autofocus` işaretli olana) taşır; klavye
kullanıcıları hemen içeriğe düşer.

## Sık yapılan hatalar

- `children`'ı `() => içerik` (parametresiz) yazıp `close` beklemek: yalnızca parametresi **olan** fonksiyon `close`
  ile çağrılır; parametresiz fonksiyon reaktif içerik sayılır.
- Form durumunu panel fonksiyonunun içinde `let $x` ile tutmak: her açılışta yeniden oluşur. Dışarıda tanımla.
- Dropdown'a komut listesi koymak: ekran okuyucu bir menü duymaz. `Menu` kullan.
- Yalnız ikonlu bir Dropdown'da `label`'ı unutmak: tetikleyicinin adı olmaz.
