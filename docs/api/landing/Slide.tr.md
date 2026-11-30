`Slide`, bir `Presentation`'ın tek sayfasıdır. Gövdesi, yerleşimi, renk tonu, isteğe bağlı süs arka planı ve isteğe bağlı
konuşmacı notları olan bir `<section class="m-slide">`'dır. Slaytın kendi başına bir davranışı yoktur: hangi slaytın
görüneceğine, değişimin animasyonuna ve notların okunmasına çevresindeki `Presentation` karar verir.

Slaytlar sabit 16:9 bir sahnede çizilir ve yazı boyutu sahneyle birlikte ölçeklenir; bu yüzden bir slayt dizüstünde de
projektörde de aynı görünür.

## Ne zaman kullanılır

- Bir sunumun her sayfası: `Presentation`'ın doğrudan alt öğesi olarak bir `Slide`.
- Sunum olmayan, bir sayfalık içerik: `SiteSection` kullanın; `Slide` yalnız bir `Presentation` içinde anlamlıdır.
- Bir slayt içinde tek tek beliren satırlar: slayda bir `Appear` koyun.

## Nasıl çalışır

`Presentation`, doğrudan alt öğeleri arasından `m-slide` sınıfı olanları toplar. Yalnız geçerli olan görünür; diğerleri
`inert` ve `aria-hidden` olur. Bir `Presentation`'a doğrudan koyduğunuz düz metin ya da sayı sizin için `title` slaytına
çevrilir; bölüm adlarından oluşan bir liste için pratiktir.

- `layout` gövdenin düzenini belirler: `content` (varsayılan: başlık ve gövde), `title` (ortalı ve büyük), `split` (iki
  sütun), `center` (her şey ortalı) ya da `image` (kenardan kenara medya).
- `tone` renkleri belirler: `plain` (varsayılan, sayfa yüzeyi), `inverse` (açık temada koyu, koyu temada açık) ya da
  `brand` (marka renk geçişi).
- `background` gövdenin arkasına konan süs katmanıdır (bir `Overlay`, bir `VideoBackground`, herhangi bir düğüm); slaydı
  doldurur.
- `notes` konuşmacı için düz metindir. `data-notes` özniteliğinde saklanır ve konuşmacı görünümünde (`presenter`)
  sıradaki slayt ve bir süre sayacıyla birlikte gösterilir. Notu olmayan slaytta görünüm bunu söyler.
- `children` slaytın gövdesidir; sıradan bir öğe ve bileşen ağacı.

## Prop'lar

- `layout` — `"title"`, `"content"` (varsayılan), `"split"`, `"center"` ya da `"image"`.
- `tone` — `"plain"` (varsayılan), `"inverse"` ya da `"brand"`.
- `background` — gövdenin arkasına çizilen düğüm.
- `notes` — konuşmacı notları (metin).
- `class` — slayda ek CSS sınıfı.
- `children` — içerik.

## Örnek

```tsx
import { Presentation, Slide, Appear } from "march/landing";

function Pitch() {
  return <Presentation label="Product pitch" transition="fade" presenterUrl="/pitch/presenter">
    <Slide layout="title" tone="brand" notes="Welcome everyone. Introduce yourself.">
      <h1>One codebase, every screen</h1>
    </Slide>
    <Slide layout="content" notes="Take about two minutes here.">
      <h2>Why it matters</h2>
      <Appear>
        <li>Components run once</li>
        <li>Signals update only what changed</li>
      </Appear>
    </Slide>
    {/* a bare string becomes a title slide */}
    {"Thank you"}
  </Presentation>;
}
```

## Erişilebilirlik ve klavye

Gizli slaytlar Tab sırasından ve erişilebilirlik ağacından çıkarılır; yalnız geçerli slayta ulaşılabilir. Tuşlar
`Presentation` üzerindedir (oklar, Page Up / Down, Space, Home, End, `F`, `P`).

## Sık yapılan hatalar

- `Slide`'ı `Presentation` dışına koymak: çizilir ama hiç gösterilmez ya da gizlenmez.
- Slaytları başka bir öğeye sarmak: sunum yalnız `m-slide` sınıflı doğrudan alt öğeleri sayar.
- Slayta uzun metin koymak: yazı sahneyle ölçeklenir ama sahnenin oranı sabittir; uzun metni birkaç slayda bölün ya da
  `Appear` kullanın.
