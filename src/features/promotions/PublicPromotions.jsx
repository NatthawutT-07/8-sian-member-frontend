import { ArrowUpRight, Clock, Gift } from 'lucide-react';
import './promotions.css';

// Keep this announcement visible independently of campaign APIs and the current date.
export default function PublicPromotions({ isMember = false }) {
  return (
    <section id="promotions" className="public-promotions" aria-labelledby="promotions-title">
      <div className="section-head">
        <h2 id="promotions-title">{isMember ? 'สิทธิ์สมาชิกของคุณ' : 'โปรโมชั่นจาก 8 เซียน'}</h2>
        <p>สิทธิพิเศษสำหรับสมาชิก 8 เซียน ถึงสิ้นปีนี้</p>
      </div>
      <div className="public-promotion-list">
        <article className="public-promotion monthly-member-promotion">
          <div className="public-promotion-top">
            <div className="public-promotion-label">
              <span className="public-promotion-icon">
                <Gift size={17} strokeWidth={1.5} />
              </span>
              <span>สิทธิพิเศษสมาชิก</span>
            </div>
          </div>
          <div className="public-promotion-content">
            <h3>โปรโมชั่น ทะเลเผา ราคาเดียว 299 บาท</h3>
            <div className="monthly-member-offer">
              <span className="monthly-member-sale">
                ราคาเดียว <strong>299</strong> บาท
              </span>
              <span className="monthly-member-grill">
                <strong>ฟรี</strong>รีฟิล
              </span>
              <span className="monthly-member-grill">
                <strong>ฟรี</strong>ตะแกรงย่าง
              </span>
            </div>
          </div>
          <div className="public-promotion-bottom">
            <span className="public-promotion-duration">
              <Clock size={16} />
              <span>ถึงสิ้นปีนี้</span>
            </span>
            {isMember ? (
              <p className="monthly-member-proof">แสดงบัตรสมาชิกด้านบนกับพนักงานเพื่อรับสิทธิ์</p>
            ) : (
              <a className="button public-promotion-cta" href="/login?next=/coupons">
                เข้าสู่ระบบแสดงบัตรสมาชิก <ArrowUpRight size={16} />
              </a>
            )}
          </div>
        </article>
      </div>
      <p className="public-promotions-note">
        ใช้สิทธิ์ได้ถึงสิ้นปีนี้ เพียงแสดงหลักฐานการเป็นสมาชิก 8 เซียน
      </p>
    </section>
  );
}
