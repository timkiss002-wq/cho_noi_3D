# Chợ Nói – Định hướng mỹ thuật môi trường

## Bản sắc thị giác

- **Chủ đề:** làng cổ Trung Hoa giữa quần thể cột đá vôi lơ lửng trong biển mây. Cảnh quan lấy cảm hứng từ núi Trương Gia Giới (cảnh quan có thật ở Hồ Nam). Không chép nhân vật, sinh vật, địa danh hay mô hình của phim nào.
- **Bảng màu ban ngày:** trời xanh ngọc nhạt (zenith `#386fb8` → chân trời `#a9c6cc`), nắng sớm vàng kem `#ffe3b8`, sương xanh xám `#a9c6cc`.
- **Vật liệu:** đá vôi `#a39a86`/`#5e5a4c`, rêu `#55703f`, ngói xám xanh, cột son `#9b2c22`, gỗ khung `#4a2c1a`, vàng trang trí `#c9a24a`.
- **Ánh sáng:** nắng ấm cho làng, đèn lồng đỏ cam ở phố, xanh lam/tím phát sáng cho rừng (giai đoạn 2).

## Ba lớp không gian

| Lớp | Thành phần | Tệp |
|---|---|---|
| Xa | 3 vòng cột đá vôi có cây trên đỉnh, đảo đá treo có dây leo, biển mây, trời | `Karst.tsx`, `Atmosphere.tsx` |
| Giữa | Đảo chơi được, nhà gỗ mái cong, cổng 牌坊, cầu, sông, thác | `ChineseBuildings.tsx`, `FloatingIslands.tsx`, `StoneBridges.tsx` |
| Gần | Cỏ lay gió, bụi cây, đá rêu, hoa, cây thuốc hái được | `Vegetation.tsx`, `GatherLayer` |

## Quy trình tài sản (asset pipeline)

- Hiện tại **toàn bộ mô hình môi trường dựng bằng code** (hình học three.js + kết cấu vẽ bằng canvas ở `textures.ts`). Không có tệp ảnh hay mô hình nào phải mua hay xin giấy phép.
- Mô hình nhân vật duy nhất từ ngoài: RobotExpressive (Quaternius, CC0).
- Máy làm việc không có Blender và không tải được thư viện mô hình ngoài (mạng chỉ cho GitHub/npm), nên chưa dùng GLB.
- **Tài sản còn thiếu (nếu muốn đẹp hơn nữa):** cây cổ thụ GLB, cổng làng điêu khắc, mô hình hổ/sói có hoạt ảnh, kết cấu PBR thật cho ngói và đá. Nguồn gợi ý có giấy phép CC0: Quaternius, Kenney, Poly Haven. Khi thêm, đặt ở `src/assets/models/<khu>/<tên>.glb` và `src/assets/textures/<loại>/`.

## Hiệu năng

- Cỏ, bụi, đá: `InstancedMesh` (mỗi loại một lần vẽ).
- Cột đá xa: gộp thành một khối hình học mỗi vòng, tự pha màu sương (không dùng fog chung).
- Mây: sprite dùng chung một kết cấu.
- Ba mức đồ họa `src/settings/quality.ts` điều chỉnh số lượng cỏ, bụi, đá, mây, hạt, bóng đổ, bloom.

## Tiến độ theo giai đoạn

| Giai đoạn | Nội dung | Trạng thái |
|---|---|---|
| 1 | Làng: trời, nền núi đá, nhà mái cong, 牌坊 新手村, đá lát, lối đất, xóm tây (村长家, 练武场 với 木桩 đánh được), bụi cây, đá rêu | Xong bản đầu |
| 2 | 发光森林 chi tiết | Chưa |
| 3 | Nhà/khu NPC vào được | Chưa |
| 4 | Gió, thời tiết, ngày đêm | Chưa |
| 5 | Hang, khu ẩn, địa danh | Chưa |
| 6 | Tối ưu tải, hiệu năng | Chưa |
