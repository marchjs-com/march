`confirm()` kullanıcıya küçük bir kipli pencerede evet / hayır sorusu sorar; Tamam düğmesine basarsa `true`, aksi hâlde
`false` ile çözülür. Tarayıcının `window.confirm`'ünün yerini alır: temana uyan, çevrilmiş, JavaScript akışını
dondurmayan ve geri dönüşü olmayan işlemi kırmızıyla işaretleyebilen bir penceredir. Koruduğu işlemin hemen önünde
`await` ile kullan.

## Ne zaman kullanılır

- Geri alması zor bir işlemden önce (projeyi silmek, bir anahtarı iptal etmek, kaydedilmemiş değişiklikleri bırakmak):
  **confirm()**.
- İşlem kolayca geri alınabiliyorsa, işi yapıp `action`'lı bir **toast()** ile Geri Al sunmak daha az böler.
- Bir değer de gerekiyorsa (yeni ad): **prompt()**; denetlenen bir işlem yazılı gerekçe istiyorsa: **askReason()**.
- Soru özel içerik istiyorsa (etkilenen öğelerin listesi, bir onay kutusu): **openDialog()**.

## Nasıl çalışır

`confirm`, `openDialog` üstüne kuruludur: `sm` boyutunda, `role="alertdialog"` olan, iletiyi bir paragraf olarak
gösteren ve alt çubukta iki düğmesi olan bir pencere. Tamam `true` ile; Vazgeç, Escape, örtüye tıklama ve × `false` ile
çözer. Sıradan bir soruda odak Tamam'a, `danger` doğruyken **Vazgeç**'e gider; böylece aceleyle basılan Enter tehlikeli
işlemi yanlışlıkla onaylamaz. İletideki satır sonları (`\n`) korunur.

## Parametreler

`confirm(question)` ya bir metin (başlık olarak kullanılır) ya da bir seçenek nesnesi alır:

- `title` — baştaki soru (varsayılan "Are you sure?", çevrilir). Metin ya da erişimci.
- `message` — altında bir açıklama (ne olacağı, neyin geri alınamayacağı).
- `danger` — `true`: Tamam düğmesi `danger` türünü kullanır, ilk odak Vazgeç'e gider. Varsayılan `false`.
- `ok` — onay düğmesinin etiketi (varsayılan "OK"). Bunun yerine işlemi adlandır: "Sil", "İptal et".
- `cancel` — vazgeç düğmesinin etiketi (varsayılan "Cancel").
- `dialog` — pencerenin kendi görünümü: `size`, `class`, `target`, `closeButton`, `closeLabel`, `motion`.

## Dönüş değeri

`Promise<boolean>`: yalnızca Tamam düğmesine basıldıysa `true`.

## Örnek

```tsx
import { confirm, toast, Button } from "march/ui";

function DeleteProject(props: { name: string; remove: () => Promise<void> }) {
  const onDelete = async () => {
    const ok = await confirm({
      title: `Delete “${props.name}”?`,
      message: "All boards and files of this project are removed.\nThis cannot be undone.",
      danger: true,
      ok: "Delete project",
    });
    if (!ok) return;
    await props.remove();
    toast("Project deleted", { kind: "success" });
  };
  return <Button variant="danger" on:click={onDelete}>Delete project</Button>;
}
```

## Erişilebilirlik ve klavye

Pencere başlığıyla adlandırılmış bir `alertdialog`'dur. Tab iki düğme arasında gezer, Enter ya da Boşluk odaktakine
basar, Escape `false` yanıtını verir. Odak, işlemi başlatan düğmeye geri döner.

## Sık yapılan hatalar

- `await`'i unutmak: `if (confirm("Delete?"))` her zaman doğrudur, çünkü bir `Promise` doğru (truthy) bir değerdir.
- Tehlikeli bir işlemde varsayılan "OK" etiketini bırakmak: bir fiil ("Sil", "At") kullanıcıya ne olacağını söyler.
- Her küçük değişiklikten önce onay istemek: bunun yerine Geri Al sun.
