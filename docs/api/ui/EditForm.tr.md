`EditForm`, eksiksiz bir "kaydı aç, düzenle, kaydet" formudur. Ona bir şema (alanlar), kaydı getiren bir `load()` ve kaydı
saklayan bir `save()` verirsiniz. Kayıt yüklenirken bir iskelet gösterir, yükleme başarısız olursa "Yeniden dene" düğmeli bir
hata kutusu gösterir; sonra **Reload** düğmesi, "Unsaved changes" rozeti ve yalnızca bir şey değişince Kaydet'i açan Sıfırla /
Kaydet çubuğuyla formu gösterir. Kaydederken önce (denetlenen değişiklikler için) kişiden bir **gerekçe** isteyebilir,
ardından "Saved" bildirimi gösterir ve yeniden yükler.

## Ne zaman kullanılır

- Ayarlar ya da profil ekranı, yönetici "kullanıcıyı düzenle" sayfası: getirilen, değiştirilen ve geri yazılan kayıtlı bir kayıt: **EditForm**.
- Boş değerlerden bir şey oluşturan ya da yükleme adımı olmayan form: `Form` (ya da kendi yerleşiminizle `useForm`).
- Çok adımlı akış: `Wizard`.

## Prop'lar

- `schema`: alanlar; bir `schema()` ya da düz tanım.
- `load()`: kaydın sözünü (promise) döndürür. Sonuç formu doldurur ve "changed" için temel olur. Açılışta ve Reload'da çağrılır.
- `save(values, { reason, changed })`: değerleri saklar. `changed`, yalnız yüklenen kayıttan farklı alanları içerir (derin
  karşılaştırma); PATCH istekleri için kullanışlıdır. `reason`, gerekçe sorulduysa doludur. Dönüş değeri `onSaved`'a gider.
- `reason`: sayı (en az karakter) ya da `{ min, title, message, purposes, danger }`; `false` / verilmemiş = soru yok. Kapatılan
  ya da boş gerekçe kaydı sessizce iptal eder.
- `title`, `description`: formun üstündeki başlık.
- `sections`: başlıklı alan grupları `[{ title, description, fields, cols }]`; `layout` (`"stack"` | `"grid"`) ve `cols`
  (varsayılan 2) alanları düzenler.
- `submitLabel`: Kaydet düğmesinin metni (varsayılan "Save"). `successMessage`: bildirim metni ya da hiç istemiyorsanız `false` (varsayılan "Saved").
- `onSaved(result, values)`: başarılı kayıttan sonra çağrılır.
- `readonly`: değerleri düzenlemeden gösterir ve işlem çubuğunu gizler.
- `extra(form)`: işlem çubuğuna ek düğmeler.
- `useResult`: true ise ve `save` bir nesne döndürürse form ondan sıfırlanır; aksi halde kayıt `load()` ile yeniden yüklenir.
- `validateOn`: `"blur"` (varsayılan), `"change"` ya da `"submit"`. `confirmLeave`: kaydedilmemiş değişiklikle çıkarken uyarır.
- `ask`, `notify`: gerekçe penceresini ve başarı bildirimini değiştirir (varsayılanlar: `askReason` penceresi, `toast`).
- `class`: bölüme eklenen sınıflar.

## Nasıl çalışır

EditForm bir form denetleyicisine (`useForm`) ve küçük bir duruma sahiptir: yükleniyor, hata ya da hazır. Yeni bir `load()`
çağrısı, hâlâ süren eskisine üstün gelir. Gönderimde form doğrulanır, yapılandırıldıysa gerekçe sorulur, sonra `save`
çalışır. Başarıdan sonra form sessizce (iskelet olmadan) yeniden yüklenir; böylece sunucunun gerçekten sakladığını gösterir.
Sıfırla düğmesi yüklenen değerleri geri getirir; bir şey değişene kadar Kaydet kapalıdır.

## Örnek

```tsx
import { EditForm } from "march/ui";

const fields = {
  name: { type: "text", label: "Name", required: true },
  email: { type: "email", label: "Email", required: true },
};

export const EditUser = (props: { id: string }) => (
  <EditForm
    schema={fields}
    title="Edit user"
    load={() => api.users.get(props.id)}
    save={(values, { changed, reason }) => api.users.patch(props.id, changed, reason)}
    reason={{ min: 10, title: "Why are you changing this?" }}
    confirmLeave
  />
);
```

## Sık yapılan hatalar

- `load`'dan kaydın alanları dışında bir şey döndürmek (`{ data }` gibi bir sarmalayıcı): olduğu gibi forma verilir.
- `save`'in yalnız değişen alanları almasını beklemek: ilk bağımsız değişken tüm değerlerdir; bağlamdaki `changed`'ı kullanın.
- `save`'den düz bir hata fırlatıp alan mesajları beklemek: alan başına göstermek için `{ fieldErrors: { name: "Taken" } }` fırlatın.
