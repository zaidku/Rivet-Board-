import net from "node:net";
import tls from "node:tls";

export type MailBox = {
  enabled: boolean;
  fromName: string;
  fromEmail: string;
  host: string;
  port: number;
  username: string;
  password: string;
  replyTo?: string;
};

export async function sendMailbox(box: MailBox, to: string, subject: string, text: string) {
  if (!box.host || !box.fromEmail || !to.includes("@")) throw new Error("Mail is not filled in");
  const secure = box.port === 465;
  const socket = await open(box.host, box.port, secure);
  const talk = new Talk(socket);
  await talk.read();
  await talk.cmd(`EHLO rivet`);
  let live = socket;
  let channel = talk;
  if (!secure) {
    await talk.cmd("STARTTLS");
    live = await startTls(socket, box.host);
    channel = new Talk(live);
    await channel.cmd("EHLO rivet");
  }
  if (box.username) {
    await channel.cmd("AUTH LOGIN");
    await channel.cmd(Buffer.from(box.username).toString("base64"));
    await channel.cmd(Buffer.from(box.password).toString("base64"));
  }
  await channel.cmd(`MAIL FROM:<${box.fromEmail}>`);
  await channel.cmd(`RCPT TO:<${to}>`);
  await channel.cmd("DATA");
  const from = box.fromName ? `${box.fromName.replace(/[<>"]/g, "")} <${box.fromEmail}>` : box.fromEmail;
  const domain = box.fromEmail.split("@")[1] || "";
  const replyTo = (box.replyTo || "").trim() || (domain ? `do-not-reply@${domain}` : "");
  const body = [
    `From: ${from}`,
    `To: ${to}`,
    ...(replyTo ? [`Reply-To: ${replyTo}`] : []),
    `Subject: ${subject.replace(/[\r\n]/g, " ")}`,
    "Auto-Submitted: auto-generated",
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "",
    text.replace(/^\./gm, ".."),
    ".",
  ].join("\r\n");
  live.write(body + "\r\n");
  await channel.read();
  await channel.cmd("QUIT").catch(() => undefined);
  live.end();
}

function open(host: string, port: number, secure: boolean) {
  return new Promise<net.Socket>((resolve, reject) => {
    const socket = secure
      ? tls.connect({ host, port, servername: host })
      : net.connect({ host, port });
    const fail = (error: Error) => {
      socket.destroy();
      reject(error);
    };
    socket.once("error", fail);
    socket.once(secure ? "secureConnect" : "connect", () => {
      socket.off("error", fail);
      resolve(socket);
    });
  });
}

function startTls(socket: net.Socket, host: string) {
  return new Promise<tls.TLSSocket>((resolve, reject) => {
    const secure = tls.connect({ socket, servername: host });
    secure.once("secureConnect", () => resolve(secure));
    secure.once("error", reject);
  });
}

class Talk {
  private buf = "";
  private pending: ((block: string) => void) | null = null;
  constructor(private socket: net.Socket) {
    socket.on("data", (chunk) => {
      this.buf += chunk.toString("utf8");
      this.pump();
    });
  }
  private pump() {
    if (!this.pending) return;
    const lines = this.buf.split(/\r\n/);
    let end = -1;
    for (let i = 0; i < lines.length - 1; i += 1) {
      if (/^\d{3} /.test(lines[i])) end = i;
    }
    if (end < 0) return;
    const block = lines.slice(0, end + 1).join("\r\n");
    this.buf = lines.slice(end + 1).join("\r\n");
    const done = this.pending;
    this.pending = null;
    done(block);
  }
  read() {
    return new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("The mail server did not answer")), 15000);
      this.pending = (block) => {
        clearTimeout(timer);
        const code = Number(block.slice(0, 3));
        if (code >= 400) reject(new Error(block.replace(/\s+/g, " ").slice(0, 180)));
        else resolve(block);
      };
      this.pump();
    });
  }
  async cmd(line: string) {
    this.socket.write(`${line}\r\n`);
    return this.read();
  }
}
