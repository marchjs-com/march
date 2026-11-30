`sanitizeNode()`, var olan bir DOM ağacını `parseHtml`'in kullandığı aynı izin listesinden geçirir ve temiz kopyayı bir
`DocumentFragment` olarak döndürür. Kendi kurmadığın düğümler için kullan: kullanıcı bir şey yapıştırdıktan ya da
sürükleyip bıraktıktan sonra bir `contenteditable` alanın içeriği, ya da başka bir kütüphanenin sana verdiği alt ağaç.

## Ne zaman kullanılır

- Elinde **düğümler** var (bir editörün kökü, bırakılmış bir parça) ve yalnızca izinli kısımları istiyorsun:
  **`sanitizeNode(node)`**.
- Elinde bir **HTML metni** var: **`parseHtml(html)`**.
- Özgün yerinde değişmeli: çocuklarını dönen parçayla değiştir (`root.replaceChildren(sanitizeNode(root))`).

## Nasıl çalışır

`node`'un çocuklarını gezer ve yeni bir ağaç kurar; özgün değiştirilmez.

- Metin düğümleri kopyalanır; yorumlar ve diğer düğüm türleri atlanır.
- Atma listesindeki öğeler (`script`, `style`, `iframe`, `svg`, `form`, `button`, `input`…) içerikleriyle atlanır.
- Şemada olmayan öğeler açılır: izinli çocukları kalır.
- İzinli öğeler yalnızca şemanın listelediği niteliklerle yeniden oluşturulur; `href` / `src` `isSafeLink`'ten geçmeli
  (güvenli adresi olmayan bağlantı düz metne döner). `code` üzerindeki `class` `language-…` biçiminde, `data-task`
  `"x"` ya da `" "` olmalıdır.
- Bahsetme çipi (`span[data-mention]`) `contenteditable="false"` ile yeniden kurulur; editör onu tek birim sayar.
- Etiketler şemadaki gibi yeniden adlandırılır (`b` → `strong`…).

`parseHtml`'den farkı, kalın ya da italiği geri kazanmak için satır içi `style`'ı okumamasıdır: düğümlerin zaten
çizilmiş DOM olduğu varsayılır ve vurgu öğelerden okunur. Boşluk olduğu gibi korunur.

## Parametreler

- `node` — **çocukları** temizlenen kök (düğümün kendisi kopyalanmaz).
- `schema` — bir `SafeSchema`; varsayılan `RICH_SCHEMA`.

## Dönüş değeri

Yeni bir `DocumentFragment`.

## Örnek

```ts
import { sanitizeNode, normalizeBlocks } from "march/dom/sanitize";

const editor = document.querySelector<HTMLElement>("[contenteditable]")!;
editor.addEventListener("drop", () => {
  // After the browser inserted whatever was dropped, clean the whole editor in one go
  queueMicrotask(() => {
    editor.replaceChildren(sanitizeNode(editor));
    normalizeBlocks(editor);
  });
});
```

## Sık yapılan hatalar

- Düğümün `outerHTML` metnini temizleyip yeniden ayrıştırmak: doğrudan düğümlerle çalışan bu işlevi kullan.
- Kök öğenin kendisinin denetlenmesini beklemek: yalnızca çocukları kopyalanır; kök güvenilmezse üst öğeyi temizle.
- Canlı düğümlerin zaten sayfada olduğunu unutmak: bir script öğesi eklenip çalıştıysa sonradan temizlemek geç kalmıştır;
  mümkünse eklemeden önce temizle.
