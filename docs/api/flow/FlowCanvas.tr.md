`FlowCanvas` bir düğüm düzenleyicisidir: kullanıcıların **düğümler** (giriş, çıkış ve form alanı olan küçük kartlar)
yerleştirdiği, portlarını **kenarlarla** bağladığı, grupladığı ve taşıdığı sonsuz, kaydırılıp yakınlaştırılabilen bir
tahta. İş akışı oluşturucuları, otomasyon araçları, veri hatları ve her türlü "kutular ve oklar" belgesi için doğru
araçtır. Bir akış deposunu çizer; veriyi kendisi tutmaz.

## Ne zaman kullanılır

- **Kullanıcının** düzenlediği, oklarla bağlı kutular: otomasyonlar, veri hatları, durum makineleri, görsel programlama.
- Yalnızca çizilecek sabit bir şema için değil (grafik ya da SVG daha hafiftir); ağaç ya da organizasyon şeması verisi
  için de değil (TreeView ya da bir grafik kullanın).
- `FlowPalette` (düğüm türlerini sürükleyip bırakma), `createFlowRunner` + `FlowControls` (akışı çalıştırıp izleme) ve
  `Minimap` (varsayılan olarak içindedir) ile birlikte kullanılır.

## Nasıl çalışır

`createFlow({ types, doc })` ile bir depo oluşturup tuvale `flow` olarak verirsiniz. Tuval deponun sinyallerini okur ve
çizer; kullanıcının her eylemi (taşıma, bağlama, silme, yapıştırma, gruplama, düzenleme) uygulamanın UndoManager'ında tek
geri alma adımı olarak depoya geri yazılır. Her düğümün konumu ve verisi ayrı sinyaldir; bir düğümü sürüklemek yalnızca o
düğümü ve kenarlarını yeniden çizer.

Kullanıcının yapabilecekleri:

- **Kaydırma**: arka planı el aracıyla (`tool="pan"`), orta tuşla, Space basılıyken, dokunmatikte tek parmakla ya da
  tekerlekle sürüklemek. **Yakınlaştırma**: Ctrl/⌘ + tekerlek, kıstırma ya da `+` / `-` (%25 ile %250 arası).
- **Seçme**: tıklama; Shift ya da Ctrl/⌘ ile birden çok düğüm; boş tuvalde kutu çizerek (`tool="select"`).
- **Bağlama**: bir porttan karşı yöndeki porta sürüklemek ya da bir portta Enter, ardından diğerinde Enter. Yalnızca
  çıkıştan girişe; asla kendine, asla yineleme, asla döngü.
- `fields` açıkken düğümlerin içindeki **alanları düzenleme** (metin, sayı, seçim, anahtar).
- **Kopyala / kes / yapıştır / çoğalt** (Ctrl/⌘ + C, X, V, D), **grupla** (Ctrl/⌘ + G; Shift+G çözer), **geri al**
  (Ctrl/⌘ + Z, Shift+Z), **düzenle** (Shift+L), **sığdır** (`0`), **bağlam menüsü** için sağ tık ya da Shift+F10.
- Çalıştırıcı bağlıyken: çalışan düğümler parlar, hata veren düğüm sarsılır ve hatasını gösterir, değerler kenarlar
  boyunca kayan noktalar olarak akar ve her kenardaki sayaç değerleri sayar.

Koordinatlar mantıksaldır: `x` satır sonuna doğru artar; sağdan sola sayfada tüm çizim aynalanır.

## Prop'lar

- `flow` (zorunlu): `createFlow`'dan gelen `FlowStore`.
- `snap`: hizalama ve noktalı arka plan için dünya biriminde ızgara adımı. Varsayılan `16`; `0` hizalamayı kapatır ve
  noktalar solar.
- `minimap`: mini haritayı satır sonu köşesinde göster. Varsayılan `true`; dar tuvallerde gizlenir.
- `tool`: boş tuvali sürüklemenin ne yaptığı: `"select"` (varsayılan, seçim kutusu çizer; Space ya da orta tuşla
  kaydırılır) ya da `"pan"`.
- `fields`: düğümlerin içindeki form denetimlerini göster. Varsayılan `true`.
- `label`: tuvalin erişilebilir adı (varsayılan "Flow editor").
- `controls`: yakınlaştırma çubuğu. `true` (varsayılan), `false` ya da `"zoom"` (− % +), `"fit"`, `"layout"` arasından
  tutulacak parçalar.
- `menu`: bağlam menüsü. `true` (varsayılan), `false` ya da yerleşik öğeleri alıp gösterilecekleri döndüren `(items,
  target) => items`.
- `motion`: kenarların çizilerek gelmesi, kayan noktalar, parlama, sarsılma, zıplama, görünüm ve yerleşim geçişleri.
  Varsayılan `true`; azaltılmış hareket ne olursa olsun kapatır.
- `labels`: düzenleyici ve düğüm rol açıklamaları, menü ve yakınlaştırma çubuğu, menü öğeleri, port ve kenar adları ve
  duyurulanlar (`connected`, `cannotConnect`, `copied(n)`, `deleted(n)`…) için kendi metinleriniz. Verilmeyen yerleşik
  metne döner.
- `class`: köke (`m-flow`) eklenen sınıflar.

Depo ayrıca kendi araç çubuğunuz için `flow.view` işlevlerini (tuval kurar) verir: `fit`, `zoomBy`, `center`, `toWorld`,
`focusNode`, `layout`.

## Örnek

```tsx
import { createFlow, createFlowRunner, FlowCanvas, FlowControls, FlowPalette } from "march/flow";
import { nodeTypes, starterDoc } from "./flow-types";

const flow = createFlow({ types: nodeTypes, doc: starterDoc });
const runner = createFlowRunner(flow);

// A bare canvas with your own menu entry and texts.
export const Editor = () => (
  <div class="editor">
    <FlowPalette flow={flow} />
    <div class="stage">
      <FlowCanvas
        flow={flow}
        snap={16}
        controls={["zoom", "fit"]}
        menu={(items) => [...items, "-", { label: "Export JSON", onSelect: () => save(flow.toJSON()) }]}
        labels={{ deleted: (n) => `${n} removed` }}
      />
      <FlowControls runner={runner} flow={flow} timeline />
    </div>
  </div>
);
```

## Erişilebilirlik ve klavye

Tuval, rol açıklamalı bir `application` bölgesidir; düğümler çalışma durumunu duyuran odaklanabilir gruplardır; portlar
"Input …" / "Output …" adlı düğmelerdir; kenar sayaçları iki ucu ve sayıyı adlandıran düğmelerdir. Tab düğümler ve
portlar arasında gezer. Ok tuşları seçimi bir ızgara adımı (Shift: dört) taşır, hiçbir şey seçili değilse görünümü
kaydırır. Delete siler. Seçimler, bağlantılar, yapıştırmalar ve yerleşim, duyurucu üzerinden nazik bir canlı bölgede
duyurulur. Azaltılmış harekette çizilerek gelme, kayan noktalar ve parlama olmaz; sayaçlar yine sayar.

## Sık yapılan hatalar

- Tuvale boyut vermemek: ebeveynini doldurur, yani ebeveynin bir yüksekliği olmalı.
- Akış deposunu yeniden çalışan bir render ya da effect içinde oluşturmak: bir kez oluşturun.
- Tuvalin akışı çalıştırmasını beklemek: `createFlowRunner` ve `FlowControls` ekleyin.
- Düğüm kimliğinde nokta kullanmak: `"a.b"`, `"düğüm.port"` başvurularını bozar ve `validateFlow` reddeder.
