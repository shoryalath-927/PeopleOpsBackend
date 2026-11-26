package com.peopleops.invitation;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

@Service
@Slf4j
public class EmailService {

    @Autowired(required = false)
    private JavaMailSender mailSender;

    @Value("${app.frontend-url:http://localhost:4200}")
    private String frontendUrl;

    @Value("${spring.mail.username:noreply@peopleops.in}")
    private String fromEmail;

    public String buildLink(String token) {
        return frontendUrl + "/#/onboard?token=" + token;
    }

    /** Fires the email asynchronously — link is already known by the caller via buildLink(). */
    @Async
    public void sendInvitationAsync(String toEmail, String orgName, String inviterName, String token) {
        String link = buildLink(token);

        if (mailSender == null) {
            log.info("=== INVITATION LINK (SMTP not configured) ===");
            log.info("To: {}  Link: {}", toEmail, link);
            log.info("=============================================");
            return;
        }

        String html = """
                <div style="font-family:Inter,sans-serif;max-width:560px;margin:0 auto;background:#f9fafb;padding:32px 24px">
                  <div style="background:#fff;border-radius:12px;padding:32px;border:1px solid #e5e7eb">
                    <div style="display:flex;align-items:center;gap:10px;margin-bottom:24px">
                      <div style="width:36px;height:36px;background:#2563eb;border-radius:9px;display:flex;align-items:center;justify-content:center">
                        <span style="color:#fff;font-size:18px">✦</span>
                      </div>
                      <span style="font-weight:700;font-size:17px;color:#111">PeopleOps Copilot</span>
                    </div>

                    <h1 style="font-size:22px;font-weight:700;color:#111;margin:0 0 8px">
                      You're invited to join <span style="color:#2563eb">%s</span>
                    </h1>
                    <p style="color:#6b7280;margin:0 0 24px;font-size:14px">
                      <strong style="color:#374151">%s</strong> has invited you to set up your account on PeopleOps — your team's HR copilot.
                    </p>

                    <a href="%s"
                       style="display:inline-block;padding:12px 28px;background:#2563eb;color:#fff;
                              text-decoration:none;border-radius:8px;font-weight:600;font-size:15px;
                              letter-spacing:.01em;margin-bottom:24px">
                      Accept invitation →
                    </a>

                    <p style="color:#9ca3af;font-size:12px;margin:0;border-top:1px solid #f3f4f6;padding-top:16px">
                      This link expires in 72 hours. If you didn't expect this invitation, ignore this email.<br/>
                      <a href="%s" style="color:#6b7280;word-break:break-all">%s</a>
                    </p>
                  </div>
                </div>
                """.formatted(orgName, inviterName, link, link, link);

        try {
            var message = mailSender.createMimeMessage();
            var helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(fromEmail, "PeopleOps Copilot");
            helper.setTo(toEmail);
            helper.setSubject(inviterName + " invited you to join " + orgName + " on PeopleOps");
            helper.setText(html, true);
            mailSender.send(message);
            log.info("Invitation email sent to {}", toEmail);
        } catch (Exception e) {
            log.error("Failed to send invitation email to {}: {}", toEmail, e.getMessage());
            log.info("=== FALLBACK INVITATION LINK ===");
            log.info("To: {}  Link: {}", toEmail, link);
        }
    }
}
