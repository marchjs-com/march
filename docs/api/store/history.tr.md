`history(node, options?)` bir store düğümüne geri al ve yinele yeteneği verir. Düğümün her değişiklikten sonraki durumunu
hatırlar ve bu durumlar arasında geri ve ileri gitmenizi sağlar; bir form editörünün, çizim aracının ya da ayarlar
sayfasının ihtiyacı budur.

## Ne zaman kullanılır

- Belge benzeri bir durum için geri al/yinele (editör içeriği, doldurulan form, pano düzeni): o düğümde **history**.
- Durumu sayfa yenilemeleri arasında saklamak: `persist`.
- Saklanacak ya da karşılaştırılacak dondurulmuş bir durum kopyası: `snapshot`.
- Hata ayıklama için nelerin değiştiğinin kaydı: `storeLog`.

## Nasıl çalışır

`history(node)` düğümün ilk kopyasını (`structuredClone`) başlangıç durumu olarak alır, sonra düğüm ve altındaki her
değişikliği dinler. Her değişiklik olayı yeni bir kopyayı geçerli durum olarak saklar ve yinele yığınını temizler.
`batch(() => { … })` içindeki bir yazma grubu **tek** olay üretir; yani tek bir geri alma adımıdır. Her şeyin geri
alınabilir olmasını istemiyorsanız tüm store'u değil, izlemek istediğiniz parçayı verin (`app.form`).

- `undo()` bir durum geri gider ve onu düğüme uygular; `redo()` yeniden ileri gider. Düğüm bir toplu işlemde yeniden
  yazılır: kayıtlı durumda olmayan anahtarlar silinir, kayıtlı anahtarlar atanır (diziler yerinde değiştirilir). Bir
  durumu uygulamak yeni geçmiş adımı oluşturmaz.
- `canUndo()` ve `canRedo()` reaktiftir: düğmeleri etkinleştirmek ya da devre dışı bırakmak için JSX içinde okuyun.
- `clear()` geçmişi ve geleceği unutur, geçerli durumu yeni başlangıç noktası yapar.
- `dispose()` dinlemeyi bırakır. Düğümün sahibi gidince çağırın.
- `limit` (varsayılan `100`) tutulan geri alma adımı sayısıdır; eskiler atılır.

Her adım tam bir kopya olduğu için düğüm klonlanabilir veri olmalıdır (düz nesneler, diziler, tarihler, sayılar,
dizgiler); fonksiyon ya da sınıf örneği olmamalı. Büyük ikili verileri izlenen düğümlerin dışında tutun.

## Parametreler ve dönüş değeri

- `node`: bir store ya da onun iç içe bir nesnesi veya dizisi.
- `options.limit`: en fazla geri alma adımı (varsayılan 100).
- `History` döndürür: `undo()`, `redo()`, `canUndo()`, `canRedo()`, `clear()`, `dispose()`.

## Örnek

```tsx
import { store, history } from "march/store";
import { Button } from "march/ui";

const app = store({ form: { title: "", tags: [] as string[] } });
const h = history(app.form, { limit: 50 });

function Editor() {
  return (
    <section>
      <input value={app.form.title} on:input={(e) => { app.form.title = e.currentTarget.value; }} />
      <Button on:click={() => app.form.tags.push("yeni")}>Etiket ekle</Button>
      <Button disabled={!h.canUndo()} on:click={() => h.undo()}>Geri al</Button>
      <Button disabled={!h.canRedo()} on:click={() => h.redo()}>Yinele</Button>
    </section>
  );
}
```

## Sık yapılan hatalar

- Tüm uygulama store'unu izlemek: ilgisiz her değişiklik bir geri alma adımı olur. Önemli düğümü izleyin.
- Bir alana yazarken kelime başına tek adım beklemek: her yazma bir adımdır; `change` olayında yazın ya da yazmaları
  `batch` ile gruplayın.
- Yok olan bir bileşende oluşturulan geçmiş için `dispose()` çağırmayı unutmak.
