`StatusBar`, bir düzenleyicinin ya da yoğun çalışılan bir uygulamanın altındaki ince şerittir; üzerinde çalıştığın
şeyin durumunu bir bakışta söyler: git dalı, imleç konumu, "Kaydediliyor…" / "Kaydedildi", hata sayısı, dosya
kodlaması. Bunların bir kısmı düz metindir, bir kısmı küçük düğmelerdir (dalı değiştirmek için dala, sorunlar listesini
açmak için hata sayısına tıklanır). Öğeler çubuğun başında ya da sonunda durur, renkli bir noktayla gösterilen bir tonu
(info, success, warn, danger, busy) olur ve çubuk daraldığında en önemsiz öğeler kesilmek yerine bir "…" menüsüne
taşınır.

## Ne zaman kullanılır

- Bir düzenleyicinin, IDE benzeri bir aracın, terminalin ya da belge uygulamasının durum satırı: **StatusBar**.
- Kullanıcının mutlaka görmesi gereken bir ileti (hata, güncelleme): sayfada **Alert** / **Notice** ya da bir
  **toast**.
- Bir panelin üstündeki araç düğmeleri sırası: **Toolbar** ya da bir **PanelHeader**'ın `actions`'ı.
- Tek bir panelin altında bir durum metni ve bir iki düğme: `as="footer"` ile `PanelHeader`.

## Nasıl çalışır

`items` türetilmiş bir değer üzerinden okunur; düz dizi, sinyal ya da erişimci verebilirsin. `side: "end"` olan öğeler
son gruba, diğerleri baş gruba gider, her biri verildiği sırayla. Listenin kendisi değişince (öğe eklenince ya da
çıkınca) çubuk öğelerini yeniden çizer. İmleç konumu gibi sık değişen değerler öğenin içinde erişimci olmalıdır
(`` text: () => `Ln ${$line}` ``): o zaman yalnızca o metin güncellenir.

Bir öğe `onSelect` ya da `command` taşıyınca **düğme** olur. `command: "editor.format"` ile öğe, `march/managers`'tan
`command()` ile kaydedilmiş bir komuta bağlanır: metin ve ikon varsayılan olarak komutun başlığı ve ikonudur, ipucu
kısayolunu gösterir, komut etkin değilken devre dışıdır, tıklanınca komutu çalıştırır. Kişinin çalıştıramayacağı bir komut öğesi (`can`
denetimi başarısız) gizlenir ve "…" menüsüne de konmaz. İkisi de olmayan öğe düz metindir.

`icon`'u olmayan öğe, tonunun renginde küçük bir `StatusDot` gösterir; `"neutral"` öğelerde nokta yoktur. `"busy"`
öğenin noktası birincil renkte yanıp söner (`pulse={false}` onu durgun tutar). Sığdırma: çubuk her öğeyi ölçer, yer
bitince önce `priority`'si en düşük öğeleri gizler ve onları iki grubun arasındaki "…" menüsünde listeler; düz metin
öğeler orada devre dışı görünür, düğmeler kullanılabilir kalır. `live` işaretli öğelerin metni değişince ekran okuyucu
onu kibar (polite) bir canlı bölge üzerinden okur (ilk değer okunmaz).

## Prop'lar

- `items` — öğeler (dizi, sinyal ya da erişimci). Her öğe:
  - `id` — tekil bir metin (zorunlu).
  - `text` — metin; metin ya da erişimci.
  - `icon` — `march/icons`'tan bir ikon (ton noktasının yerini alır).
  - `side` — `"start"` (varsayılan) ya da `"end"` (yazı yönünü izler).
  - `tone` — `"neutral"` (varsayılan), `"info"`, `"success"`, `"warn"`, `"danger"` ya da `"busy"`; değer ya da
    erişimci. `danger` öğenin metni de tehlike renginde çizilir.
  - `title` — ipucu ve erişilebilir açıklama.
  - `onSelect` — öğeyi düğme yapar, tıklanınca çalışır.
  - `command` — bir komut kimliği: öğeyi o komuta bağlı bir düğme yapar.
  - `priority` — yer darken büyük olan çubukta daha uzun kalır (varsayılan `0`).
  - `live` — `true`, metin değişikliklerini kibarca duyurur.
- `label` — çubuğun erişilebilir adı, varsayılan çevrilmiş "Status bar" ("Durum çubuğu"). Canlıdır.
- `moreLabel` — "…" menü düğmesinin erişilebilir adı, varsayılan "More status" ("Diğer durum bilgileri"). `moreIcon` —
  onun ikonu.
- `overflow` — `false`: "…" menüsü yok, her öğe çubukta kalır (sığmayan kısım çubukta kırpılır).
- `dot` — `true` (varsayılan) ton noktası; `false` hiç; `(tone, item) => node` kendi işaretin (`tone` bir erişimcidir).
- `pulse` — `false`, meşgul noktaların yanıp sönmesini durdurur.
- `class` — kök `.m-sbar`'a eklenen sınıflar.

## Örnek

```tsx
import { StatusBar } from "march/ui";
import { gitBranch, alertTriangle } from "march/icons";

function EditorStatus(props: { pickBranch: () => void; showProblems: () => void }) {
  let $line = 1, $col = 1, $errors = 0, $saving = false;
  return <StatusBar label="Editor status" items={[
    { id: "branch", icon: gitBranch, text: "main", onSelect: props.pickBranch, title: "Switch branch", priority: 5 },
    // the tone and text follow the signals; only this item updates
    { id: "errors", icon: alertTriangle, text: () => String($errors), tone: () => ($errors ? "danger" : "neutral"),
      onSelect: props.showProblems, priority: 8 },
    { id: "pos", side: "end", text: () => `Ln ${$line}, Col ${$col}`, priority: 4 },
    // a busy dot while saving; screen readers hear "Saving…" then "Saved"
    { id: "save", side: "end", text: () => ($saving ? "Saving…" : "Saved"), tone: () => ($saving ? "busy" : "success"),
      live: true, priority: 9 },
    // runs the registered "editor.format" command; text, icon and shortcut come from it
    { id: "format", side: "end", command: "editor.format" },
  ]} />;
}
```

## Erişilebilirlik ve klavye

Çubuk, `label` ile adlandırılmış bir `role="region"`'dır. Düğme öğeler gerçek düğmelerdir; Tab ile ulaşılır, Enter ya
da Boşluk ile çalışır; `title` ipucu ve `aria-description` olur, komutun kısayolu ipucuna eklenir; sonradan verilen bir `title` ya da kısayol da izlenir (sarmalayıcı eklenmez, ipucu boşken
sessiz kalır). Metin öğeler düz
metindir, odaklanamaz. "…" menüsüne taşınan öğelere menüden ulaşılır. Tonlar hiçbir zaman yalnızca renkle
gösterilmemeli: durumu `text` içinde yaz.

## Sık yapılan hatalar

- Tek bir sayıyı değiştirmek için bütün `items` dizisini yeniden kurmak: her öğe yeniden çizilir. `text` / `tone` için
  erişimci kullan.
- "Hata" demek için nokta rengine güvenmek: kelimeleri `text`'e (ya da bir ikon) ekle; renk tek başına okunmaz.
- Her öğeyi `live` yapmak: ekran okuyucu her tuş vuruşunda konuşur. Kaydetme durumu ya da derleme sonucu için kullan.
