`Popover` bir tetikleyiciyi (genellikle bir düğme) yanında açılan küçük, yüzen bir panelle eşleştirir: bir süzgeç formu,
bir sütun seçici, "bağlantı ekle" formu, bir tarih paneli, bir seçenek listesi. Pencereden farklı olarak sayfayı
kilitlemez: örtü yoktur, sayfanın geri kalanı kullanılabilir kalır ve dışarıda herhangi bir yere basmak paneli kapatır.
Bileşen paneli tetikleyicinin yanına yerleştirir, yer yoksa ters yöne çevirir, tetikleyicinin ARIA bilgisini bağlar,
odağı panele taşıyıp geri getirir ve açık durumunu senin için tutar ya da seninkini izler.

## Ne zaman kullanılır

- Tek bir düğmeye bağlı küçük bir denetim paneli (süzgeçler, sıralama seçenekleri, paylaşma formu): **Popover**.
- Bir komut listesi (Düzenle, Çoğalt, Sil): **Menu** (menü rollerini ve ok tuşlarıyla gezinmeyi ekler).
- Bir alan için seçilecek değerler listesi: **Select**, **Combobox** ya da Popover içinde **OptionList**.
- Üzerine gelince çıkan kısa, salt okunur ipucu: **Tooltip** ya da ortak prop `m:tip`.
- Tüm dikkati isteyen ya da yanlışlıkla bir tıklamayla kapanmaması gereken iş: **Dialog**.
- Zaten var olan bir öğeye asılan yalnız panel (sarmalayıcısız): **PopoverPanel**.

## Nasıl çalışır

Popover bir kez çalışır ve tetikleyicinin çevresinde bir `<span class="m-popover">` döndürür. Panel bu span'ın içinde
değildir: açıkken bir `Portal` aracılığıyla `popover` katmanında (`role="menu"` / `"listbox"` için `menu` katmanında)
çizilir; böylece `overflow: hidden` bir üst öğe onu kesemez ve panel çapasının tema ve renk kapsamını korur.

- **Açık durumu.** `open` verilmezse açılır pencere kendi durumunu tutar (`defaultOpen` ile başlar). `open` verilince
  denetimlidir: bir sinyal doğrudan okunur ve yazılır (iki yönlü), `bind:open` bir okuyucu ve bir yazıcı verir, düz bir
  değer ya da erişimci yalnızca okunur: o zaman kapanış yalnızca `setOpen` / `onOpenChange`'i çağırır, değeri senin
  güncellemen gerekir.
- **Tetikleyici.** Bir düğüm (`Button`, `IconButton`) paneli açıp kapatan bir tıklama dinleyicisi ve `aria-haspopup`,
  `aria-expanded`, `aria-controls` alır. Metin, ikincil bir `Button`'a dönüşür. `(api) => node` biçimindeki bir işlev
  `{ open, close, toggle, isOpen }` alır ve kendini bağlar; döndürdüğü düğüm yine ARIA bilgisini alır.
- **Kapanma.** Panelin ve çapasının dışına basmak kapatır (odak tıkladığın yerde kalır); Escape kapatır ve odağı
  tetikleyiciye geri verir, alttaki bir pencere görmeden önce onu alır. `closeOnOutside={false}` ve
  `closeOnEscape={false}` bunları kapatır.
- **İçerik.** Alt öğeler panel her açıldığında oluşturulur. Parametreli bir işlev alt öğesi, `(close, api) => …`,
  `close(refocus?)` alır: `close(true)` odağı da tetikleyiciye geri taşır.
- **Odak.** Açılınca odak paneldeki ilk denetime gider (`data-autofocus` taşıyan öğe önce gelir); `autoFocus={false}`
  ise ya da odak zaten içerideyse gitmez.

## Prop'lar

- `trigger` — onu ne açar: düğüm, metin ya da `(api) => node`. `anchor` kullanıp `open`'ı denetliyorsan verme.
- `anchor` — paneli tetikleyici yerine göre yerleştireceği öğe (ya da onu döndüren erişimci): bir alan, imleç kutusu.
- `open` / `bind:open` / `setOpen` — denetimli durum, yukarıya bak. `defaultOpen` — kendi durumu, başta açık.
- `onOpenChange(open, why)` — her değişimde çağrılır; `why`: `"trigger"`, `"outside"`, `"escape"`, `"close"` (başlıktaki
  kapatma düğmesi) ya da `"api"` (`close` / `open` işlevleri).
- `placement` — `"bottom-start"` (varsayılan), `"bottom"`, `"bottom-end"`, `"top-start"`, `"top"`, `"top-end"`,
  `"right-start"`, `"left-start"`. Yer yoksa ters yöne geçer.
- `title` — paneli de adlandıran küçük bir başlık çubuğu (`<h2>`). `closable` — o başlıktaki kapatma düğmesi (başlık
  varsa varsayılan `true`). `closeLabel` — onun erişilebilir adı (varsayılan "Close").
- `label` — başlık yokken panelin erişilebilir adı.
- `role` — `"dialog"` (varsayılan), `"menu"`, `"listbox"`, `"tooltip"` ya da hiçbiri için `null`. İçerik gerçekte neyse
  onun rolünü kullan; tetikleyicinin `aria-haspopup`'ı onu izler.
- `width` — `"auto"` (varsayılan, içerik kadar), `"sm"` (14rem), `"md"` (20rem), `"lg"` (28rem).
- `flush` — içeriğin çevresinde iç boşluk yok (paneli dolduran bir liste).
- `footer` — içeriğin altında bir çubuk, genellikle düğmeler.
- `motion` — giriş: `"scale"` (varsayılan), `"fade"`, `"rise"`, `"none"`. Azaltılmış hareket tercihinde her zaman
  hemen görünür.
- `color` — panelin içi için tema renk belirteci (varsayılan: tetikleyicinin renk kapsamı).
- `class` — tetikleyicinin çevresindeki sarmalayıcının sınıfları; `panelClass` — yüzen panelin sınıfları.
- `id` — panelin id'si (varsayılan olarak üretilir); `panelProps` — panelin diğer öznitelikleri ve dinleyicileri
  (`onKeydown`, `ref`, `data-*`).
- `closeOnOutside`, `closeOnEscape`, `autoFocus` — varsayılan `true`.

## Olaylar

`onOpenChange(open, why)` ve denetimli durum için `setOpen(open)`.

## Örnek

```tsx
import { Popover, Button, Checkbox } from "march/ui";
import { filter } from "march/icons";

function OrderFilters(props: { apply: (f: { paid: boolean; shipped: boolean }) => void }) {
  let $paid = false;
  let $shipped = false;
  return <Popover trigger={<Button icon={filter}>Filters</Button>} title="Filter orders" placement="bottom-end"
    width="md">
    {(close) => <div class="filters">
      <Checkbox bind:value={$paid} label="Paid" />
      <Checkbox bind:value={$shipped} label="Shipped" />
      {/* close(true): close the panel and put focus back on the Filters button */}
      <Button variant="primary" size="sm"
        on:click={() => { props.apply({ paid: $paid, shipped: $shipped }); close(true); }}>Apply</Button>
    </div>}
  </Popover>;
}
```

## Erişilebilirlik ve klavye

Tetikleyici `aria-haspopup`, `aria-expanded` ve `aria-controls` alır. Panel verilen `role`'ü (varsayılan `dialog`)
taşır ve başlığıyla ya da `label` ile adlandırılır; kipli değildir, sayfaya Tab ile ulaşılmaya devam edilir. Açılış
odağı panele taşır; Escape ve başlıktaki kapatma düğmesi odağı tetikleyiciye geri verir; dışarıya basmak odağı
taşımadan kapatır.

## Sık yapılan hatalar

- `open={$open.peek()}` ya da sabit bir değer vermek: hiç değişmeyen denetimli değer paneli olduğu gibi bırakır.
  `bind:open={$open}` kullan.
- `setOpen` / `onOpenChange` olmadan `open`'a düz bir erişimci vermek: dışarı tıklamak ve Escape onu kapatamaz.
- Komut listesini `role="dialog"` olan bir Popover'a koymak: `role="menu"` ve ok tuşlarını getiren **Menu**'yü kullan.
- Paneldeki durumun kapanınca korunacağını sanmak: her açılışta yeniden kurulur; örnekteki gibi değerleri dışarıdaki
  sinyallerde tut.
