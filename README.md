# Đêm Hát Ké, bàn manh mối

Web phát thẻ cho kịch bản sát *Đêm Hát Ké*: 6 người chơi, 1 người dẫn.

- **Người dẫn** vào bằng mật khẩu, chuyển từng phần, chia thẻ, mở phiếu kín, gửi thư.
- **Người chơi** mở đường dẫn riêng do người dẫn gửi. Thẻ kín chỉ hiện trên máy của người đó.
- Phong bì, thư, giấy tờ và Lá Mặt đều nằm trên web, không cần in.
- Nội dung thẻ trong `data.js` đã mã hóa bằng mật khẩu người dẫn. Nếu bạn sắp chơi thì cứ yên tâm, đọc mã nguồn không lộ gì.

Chạy trên máy: `node tools/serve.mjs`, rồi mở `http://localhost:5180`. Thêm `?local=1` để thử nhiều tab mà không cần mạng.

Đồng bộ qua bảng `room_states` trên Supabase, cấu hình trong `supabase-config.js`. Người dẫn phải mở bằng https hoặc localhost.
 
