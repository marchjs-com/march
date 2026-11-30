`FlowPalette`, bir `FlowCanvas`'ın yanındaki düğüm türleri rafıdır: kategorilere ayrılmış, aranabilir kart listesi; insanlar
istedikleri düğümleri buradan tuvale sürükler (ya da tıklar). Türleri akış deposundan okur ve düğümleri o depoya ekler;
yani tek bir prop'la bağlanır.

## Ne zaman kullanılır

Kullanıcıların düğüm oluşturduğu her `FlowCanvas`'ın yanında. Akışınızın sabit bir düğüm kümesi varsa ve kullanıcılar
yalnızca bağlıyorsa gerekmez. Bağlam menüsünden düğüm eklemek için tuvalde aynı türlerden üretilmiş "Add" öğeleri zaten
vardır.

## Prop'lar

- `flow` (zorunlu): yeni düğümlerin eklendiği (ve görünümü nereye düşeceklerini belirleyen) akış deposu.
- `types`: sunulacak türler; varsayılan akışın her türü. Süzülmüş bir palet için alt küme verin.
- `snap`: bırakırken kullanılan ızgara adımı, bir sayı (varsayılan `16`). Tuvalin `snap` değeriyle eşleştirin.
- `search`: arama kutusunu göster (varsayılan `true`). Arama türün etiketi, açıklaması ve kategorisiyle eşleşir.
- `categories`: kategori başlıklarını göster (varsayılan `true`). `category`'si olmayan türler başlıksız listelenir.
- `descriptions`: kartın açıklama satırını göster (varsayılan `true`).
- `grip`: kartın sonundaki tutma noktaları (varsayılan `true`).
- `renderCard`: `(type) => node`, kendi kart içeriğiniz. Kart düğme olarak kalır; sürükleme, tıklama ve Enter çalışır.
- `empty`: eşleşmeyen aramanın gösterdiği: `true` (varsayılan metin), `false` (hiçbir şey) ya da kendi düğümünüz.
- `motion`: sürüklenen kartın eğilmesi, tuvale erimesi ve geri uçuşu (varsayılan `true`).
- `labels`: `region` (varsayılan "Node types"), `search`, `hint` (kartın ekran okuyucu ipucu) ve `empty`.
- `onAdd(id, type)`: bir düğüm eklendikten sonra yeni düğümün kimliğiyle çağrılır.
- `class`: köke (`m-flowpal`) eklenen sınıflar.

## Nasıl çalışır

Her kart bir düğmedir. **Sürüklemek**: 5 px sonra kartın bir kopyası "drag" katmanında imlecin altında süzülür; tuvalin
üzerinde vurgulanır, bırakıldığında düğüm o noktada, ızgaraya hizalı oluşturulur ve kart erir. Tuvalin dışında bırakılırsa
kart geri uçar ve hiçbir şey eklenmez. **Tıklamak** ya da **Enter** / Space: düğüm geçerli görünümün ortasına eklenir;
klavyeyle art arda eklemeler üst üste binmesin diye 24 px kayarak yayılır. Yeni düğüm seçilir ve depo ekleme işlemini tek
geri alma adımı olarak kaydeder. Liste yazdıkça süzülür.

## Örnek

```tsx
import { createFlow, FlowCanvas, FlowPalette } from "march/flow";

const flow = createFlow({ types, doc });

<div class="editor">
  <FlowPalette
    flow={flow}
    snap={16}
    descriptions={false}
    labels={{ search: "Find a step" }}
    onAdd={(id) => flow.view.peek()?.focusNode(id)}
  />
  <FlowCanvas flow={flow} snap={16} />
</div>
```

## Erişilebilirlik ve klavye

Palet bir `region`'dur ("Node types"), arama kutusu etiketlidir, her kart türün etiketi ve açıklamasıyla adlandırılmış
bir düğmedir ve gizli bir ipucu taşır: "Drag onto the canvas, or press Enter to add it in the middle". Tab kartları gezer;
Enter odaktakini ekler.

## Sık yapılan hatalar

- Palette ve tuvalde farklı `snap` değerleri kullanmak: bırakılan düğümler tuvalin ızgarasının dışına düşer.
- Tuval bağlanmadan paleti bağlamak: orta noktayı soracak görünüm olmadığı için tıklamalar başlangıç noktasına ekler.
- `renderCard` içeriğine kendi düğmelerini koymak: kartın kendisi bir düğmedir, iç içe denetimler geçersizdir.
