# check-schema

Kiểm tra JSON Schema của lớp 2 bằng [Ajv](https://ajv.js.org/):
mọi tệp `fixtures/valid/*.{extension,manifest}.json` phải hợp lệ, mọi tệp `fixtures/invalid/*` phải bị từ chối
(kèm lý do mong đợi in ra để người đọc xem có đúng ý không).

```
cd tools/check-schema
npm install
npm test
```

Mỗi tệp trong `fixtures/invalid/` có khoá `x-why` ghi lý do cố ý sai.
Giấy phép: MIT.
