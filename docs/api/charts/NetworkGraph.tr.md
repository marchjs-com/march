`NetworkGraph`, bir şeyler kümesini (düğümler) ve aralarındaki ilişkileri (bağlantılar) çizer: kişiler ve kim kimle
çalışıyor, servisler ve hangisi hangisini çağırıyor, sayfalar ve bağlantıları. Düğüm bir nokta, bağlantı iki nokta
arasındaki çizgidir. Varsayılan yerleşim bir *kuvvet benzetimidir*: düğümler birbirini iter, bağlantılar uçlarını çeker
ve resim, verinin yapısını gösteren kümelere oturur; en çok bağlantılı düğümler ortada toplanır. Düğümler sürüklenebilir,
görünüm yakınlaştırılıp kaydırılabilir, gruplar renklendirilip göstergede listelenir.

## Ne zaman kullanılır

- Bağlantı örüntüsünün asıl mesele olduğu öğeler arası ilişkiler: **NetworkGraph**.
- Aşamalar arasında miktarlı akışlar: **SankeyChart**; tek bir kümenin üyeleri arasında akışlar: **ChordChart**.
- Kesin hiyerarşi (ebeveyn ve çocuklar): graf değil, ağaç görünümü ya da organizasyon şeması bileşeni.
- Görünür küme olmayan yüzlerce düğüm: graf bir yumağa döner; önce süz ya da topla.

## Nasıl çalışır

`NetworkGraph` bir kez çalışır ve bir öğe döndürür; her prop düz değer ya da sinyal / fonksiyon alır.

- **Düğümler.** `nodes` satır listesidir; `id` (varsayılan anahtar `"id"`) benzersiz kimlik, `label` (`"label"`, yoksa
  kimlik) yazı, `group` (`"group"`) renk grubu, `value` (`"value"`) boyuttur. `nodes` vermezsen düğümler `links`'te geçen
  kimliklerden oluşturulur.
- **Bağlantılar.** `links`, `source` ve `target` alanlı satırların listesidir (varsayılan anahtarlar; her biri bir düğüm
  kimliği ya da `id`'si olan bir nesnedir) ve kalınlığı ile çekimi belirleyen isteğe bağlı bir `weight` (varsayılan
  anahtar `"value"`, yoksa 1). Bilinmeyen ya da gizli bir düğüme giden bağlantı atılır. Tekrarlanan çiftler ayrı
  bağlantı olarak kalır. `directed` hedef uca ok başı ekler.
- **Boyut.** Düğümün yarıçapı, değerinin kareköküne göre `nodeSize`'ın küçük sayısından büyüğüne (varsayılan
  `[5, 16]` px) gider. `value` alanı yoksa düğümün boyu bağlantı sayısıdır.
- **Yerleşimler.** `layout="force"` (varsayılan) benzetimi çalıştırır; `"circle"` ve `"grid"` düğümleri halka ya da ızgara
  olarak dizer. Düğümler yerleşimler arasında kayar. Benzetim animasyon saatinde adım atar, soğuyunca durur, veri
  değişince yumuşakça yeniden başlar ve var olan düğümlerin yerini korur; yeni düğümler ortadan fışkırır.
  `animate={false}` (ya da azaltılmış hareket) ile yerleşim animasyonsuz, bir anda hesaplanır.
- **Benzetimi ayarlama.** `charge` (varsayılan -160; daha negatif daha sert iter), `linkDistance` (60 px), `linkStrength`
  (0..2, varsayılan 1), `center` (ortaya çekim, 0..1, varsayılan 0.06), `collide` (düğümler üst üste binmez; `true` =
  3 px ara, sayı = o boşluk, `false` kapalı).
- **Gruplar.** Her ayrı `group` değeri paletten bir renk alır ve iki ya da daha fazla grup varsa göstergede, tüm grubu
  (ve bağlantılarını) gizleyen bir öğe alır. `groupLabels` yeniden adlandırır; `colors` paleti değiştirir.
- **Etiketler.** `labels`: `true`, `false` ya da `"hover"` (üstüne gelinen düğüm ve komşuları). Varsayılan 60 düğüme
  kadar `true`, üstünde `"hover"`'dır. Bir düğümün üstüne gelmek onu ve komşularını öne çıkarır.
- **Gezinme.** `draggable` (varsayılan `true`): düğümü sürükleyerek taşırsın ve sabitlenir; bırakmak için çift tıkla.
  `zoom` (varsayılan `true`): tekerlek ya da iki parmak yakınlaştırır, arka planı sürüklemek kaydırır, çift tıklama ya
  da "Reset view" düğmesi grafı yeniden sığdırır. Yerleşim durulunca görünüm grafa sığdırılır; sen oynattıysan
  dokunulmaz.

## Prop'lar

- `nodes`, `links`, `id`, `label`, `group`, `value`, `source`, `target`, `weight` — veri (yukarıda).
- `layout`, `charge`, `linkDistance`, `linkStrength`, `center`, `collide` — yerleşim.
- `nodeSize`, `labels`, `directed`, `groupLabels` — görünüm.
- `zoom`, `draggable` — etkileşim.
- `format` — araç ipucu ve tablo için değer biçimi (varsayılan `"number"`).
- `tooltip` — `true` (varsayılan), `false` ya da `(node) => content`.
- `legend` — iki ya da daha fazla grup varsa varsayılan olarak görünür; `false` gizler.
- `animate`, `title`, `description`, `empty`, `class`, `colors`, `width`, `height` (varsayılan 360), `export` — ortak
  grafik prop'ları.

## Olaylar

- `onSelect(node)` — düğüme tıklanınca ya da odaktaki düğümde Enter / Space'e basılınca. `node`
  `{ id, label, group, value, degree, neighbors, datum, index }` biçimindedir: `degree` bağlantı sayısı, `neighbors`
  bağlı düğümlerin kimlikleri, `datum` senin satırın (düğümler bağlantılardan geldiyse `undefined`).

## Örnek

```tsx
import { NetworkGraph } from "march/charts";

function Team() {
  let $layout: "force" | "circle" = "force";
  let $who = "";
  const people = [
    { id: "ada", team: "Core", seniority: 9 },
    { id: "bob", team: "Core", seniority: 4 },
    { id: "cem", team: "Web", seniority: 6 },
    { id: "dina", team: "Web", seniority: 3 },
    { id: "eli", team: "Ops", seniority: 5 },
  ];
  const works = [
    { from: "ada", to: "bob", hours: 12 }, { from: "ada", to: "cem", hours: 4 },
    { from: "cem", to: "dina", hours: 9 }, { from: "bob", to: "eli", hours: 3 },
    { from: "dina", to: "eli", hours: 2 },
  ];
  return (
    <div>
      <button on:click={() => ($layout = $layout === "force" ? "circle" : "force")}>Switch layout</button>
      <NetworkGraph
        nodes={people} links={works} group="team" value="seniority" source="from" target="to" weight="hours"
        layout={$layout} height={380} onSelect={(n) => ($who = `${n.label} knows ${n.neighbors.join(", ")}`)}
        title="Who works with whom"
      />
      <p>{$who}</p>
    </div>
  );
}
```

## Erişilebilirlik ve klavye

SVG `role="img"` taşır, `title` / `description` alır ve odaklanabilir. Ok tuşları o yöndeki en yakın düğüme geçer,
Home / End ilk / son düğüme gider, Enter ya da Space odaktaki düğümü seçer, `+` / `-` yakınlaştırır, `0` görünümü
sıfırlar, Escape önce odağı temizler sonra görünümü sıfırlar. Gizli bir tablo her düğümü grubu, değeri ve bağlantı
sayısıyla listeler. Yerleşim bir okuma sırası olmadığından tablo grafın sadık metin biçimidir.

## Sık yapılan hatalar

- `nodes`'ta olmayan kimlikleri anan bağlantılar: sessizce atılır; yazımı ve türleri kontrol et (`1` ve `"1"` aynı kimliktir,
  yazıya çevrilir).
- Yinelenen düğüm kimlikleri: kimlikler benzersiz olmalı; bağlantılar ve konumlar kimliğe göre eşleşir.
- Sabit koordinat beklemek: yerleri benzetim belirler; sabit konum için `layout="circle"` ya da `"grid"` kullan.
- Binlerce düğüm: benzetim tarayıcıda ana iş parçacığında çalışır; önce veriyi azalt.
