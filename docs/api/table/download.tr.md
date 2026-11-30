`download(filename, content, type?)` metni ya da bir `Blob`'u, kişi bir indirme bağlantısına tıklamış gibi, cihazına dosya
olarak kaydeder. İçerik için geçici bir nesne URL'si kurar, `download` özniteliği olan görünmez bir bağlantıya tıklar ve
URL'yi hemen sonra serbest bırakır. Ağ üzerinden hiçbir şey gönderilmez. `table.exportCSV()` ve `table.exportJSON()` bunu
kullanır; metin olarak elinizde bulunan her şeyi (rapor, yapılandırma, günlük) kaydetmek için siz de çağırırsınız.

## Ne zaman kullanılır

- Üretilmiş metni ya da `Blob`'u bir tıklama işleyicisinden dosya olarak kaydetmek: **download**.
- Tabloyu dışa aktarmak: `table.exportCSV()` / `exportJSON()`; bunlar zaten bunu çağırır.
- Sunucuda zaten duran dosya: normal bir `<a href download>` bağlantısı; Blob gerekmez.
- `document` olmayan sunucu ya da test kodu: bu bir tarayıcı ister.

## Parametreler

- `filename` - önerilen ad, uzantısıyla (`"report.csv"`). Tarayıcı kişinin adı değiştirmesine izin verebilir.
- `content` - bir metin ya da bir `Blob`.
- `type` - MIME türü (varsayılan `"text/plain;charset=utf-8"`). Dosya tanınsın diye `"text/csv;charset=utf-8"`,
  `"application/json"` vb. verin.

## Dönüş değeri

Oluşturduğu nesne URL'si metni. Bir sonraki olay döngüsü turunda serbest bırakılır; bu yüzden yalnızca günlük ya da test için işe yarar,
bağlantı vermek için değil.

## Örnek

```tsx
import { download, toCSV } from "march/table";
import { Button } from "march/ui";

const columns = [{ key: "name" }, { key: "score" }];
let $rows = [{ name: "Ada", score: 10 }];

export default () => (
  <Button on:click={() => {
    // a BOM at the start makes Excel read the file as UTF-8
    const csv = toCSV($rows, columns, { bom: true });
    download("scores.csv", csv, "text/csv;charset=utf-8");
  }}>
    Download CSV
  </Button>
);
```

## Sık yapılan hatalar

- Kullanıcı eylemi dışında çağırmak: bazı tarayıcılar tıklama ya da tuş basışıyla başlamayan indirmeleri engeller.
- `filename`'de uzantıyı unutmak: dosya türsüz kaydedilir.
- Döndürülen URL'yi sonra kullanmak için saklamak: zaten serbest bırakılmıştır.
