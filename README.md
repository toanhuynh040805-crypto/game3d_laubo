# Nhà Gỗ • Ca tối

Game 3D một người chơi mô phỏng ca tối từ 17:00 đến tối đa 23:30. Mục tiêu thu tiền ít nhất 10 trong 15 nhóm khách. Có 28 bàn và 11 nhân vật. Phần thời gian mô phỏng tác động tới lượt khách, bếp, nước và độ hài lòng.

## Chạy bằng VS Code

Cài Node.js 20 trở lên. Mở Terminal tại thư mục có package.json.

```sh
npm ci
npm run dev
```

- Máy tính mở http://localhost:5173
- Điện thoại Android, iPhone hoặc iPad dùng chung Wi-Fi với máy tính. Trên Windows chạy ipconfig trong terminal khác, tìm IPv4 của Wi-Fi. Ví dụ nếu là 192.168.1.12 thì mở http://192.168.1.12:5173 trên Chrome hoặc Safari. Cho phép Node trên mạng riêng nếu Windows hỏi. Giữ máy tính chạy. Dùng trình duyệt mới hỗ trợ WebGL 2 và import maps. Không mở index.html bằng cách nhấp đúp.
- Máy chủ chỉ dùng thử trong mạng nội bộ. Không cần cài ứng dụng trên điện thoại.

## Chơi

Vuốt trên nhân vật để xoay. Chọn ‹ › để đổi người. Nút Cận mặt để xem đầu 3D. Vào ca, kéo cần trái để đi và vuốt cảnh để nhìn quanh. Nút vàng đi đến việc đang chọn, nhấn lại khi đến nơi để thao tác. Công việc cho chọn bàn khác. Trên máy tính dùng WASD, kéo chuột, E và phím mũi tên trái phải. Nút ×1 chuyển tốc độ 1/2/4. Tạm dừng để xem kết quả hoặc về menu. Tự lưu một ca trên trình duyệt hiện tại.

- Quản lý có thể làm mọi việc hoặc phân công từ xa. Mở Công việc để chọn việc khác trong lúc chờ.
- NV08–10 nhận đơn và thu tiền, chọn đúng hai món khách gọi. Số lượng nhập tự động. Sau khi chọn tiền mặt hoặc chuyển khoản, đến thu ngân xác nhận. Thanh toán chỉ mô phỏng.
- NV11–15 lấy món ở bếp, giao đúng bàn và dọn. NV16 soạn đúng nước, NV17 bưng nước. Máy hỗ trợ việc ngoài vai đang chơi. Vị trí ban đầu theo khu vực, khi thiếu người có thể hỗ trợ chéo.
- Chờ lâu khách có thể bỏ về. Hết ca xem điểm, mức hài lòng và doanh thu. Có thể tăng tốc khi chờ bếp.

## Phát triển

Chạy npm run check để kiểm tra dữ liệu 3D và logic. src/roster.js chứa tên, chiều cao, vị trí. src/character.js tinh chỉnh hình thể. src/view.js dựng cảnh Three.js và diễn hoạt. src/navigation.js tìm đường. src/game.js điều khiển ca. src/main.js xử lý tương tác. src/layout.js chứa giá giả lập và vị trí ước lượng.

Mô hình V06 đã gồm đầu 3D cách điệu. Muốn chỉnh sâu trong Blender, chạy node scripts/export.mjs để ghép các khối nén thành world.glb. Không commit file xuất trùng lặp. Mô hình và giá món chỉ phục vụ game.
