class ArrowPointer {
  constructor() {
    this.cursor = document.querySelector(".curzr-arrow-pointer");
    if (!this.cursor) return;

    this.cursorSize = 20;
    this.degrees = 57.296;

    // Posição real do mouse (alvo)
    this.targetX = window.innerWidth / 2;
    this.targetY = window.innerHeight / 2;

    // Posição atual renderizada (suavizada)
    this.currentX = this.targetX;
    this.currentY = this.targetY;

    // Controle de rotação
    this.previousPointerX = this.targetX;
    this.previousPointerY = this.targetY;
    this.angle = 0;
    this.previousAngle = 0;
    this.targetAngle = 0;
    this.currentAngle = 0;

    // Ajuste de suavidade (0.08 = bem suave/lento, 0.25 = mais rápido/firme)
    this.positionEase = 0.18;
    this.rotationEase = 0.15;

    Object.assign(this.cursor.style, {
      boxSizing: "border-box",
      position: "fixed",
      top: "0px",
      left: `${-this.cursorSize / 2}px`,
      zIndex: "2147483647",
      width: `${this.cursorSize}px`,
      height: `${this.cursorSize}px`,
      userSelect: "none",
      pointerEvents: "none",
      willChange: "transform",
      opacity: "1",
    });

    this.cursor.removeAttribute("hidden");
    this.animate();
  }

  move(event) {
    if (!this.cursor) return;

    this.previousPointerX = this.targetX;
    this.previousPointerY = this.targetY;

    this.targetX = event.clientX;
    this.targetY = event.clientY;

    const distanceX = this.previousPointerX - this.targetX;
    const distanceY = this.previousPointerY - this.targetY;
    const distance = Math.hypot(distanceX, distanceY);

    if (distance > 1) {
      this.rotate(distanceX, distanceY);
    }
  }

  rotate(distanceX, distanceY) {
    const unsortedAngle =
      Math.atan(Math.abs(distanceY) / Math.abs(distanceX)) * this.degrees;
    this.previousAngle = this.angle;

    if (distanceX <= 0 && distanceY >= 0) {
      this.angle = 90 - unsortedAngle;
    } else if (distanceX < 0 && distanceY < 0) {
      this.angle = unsortedAngle + 90;
    } else if (distanceX >= 0 && distanceY <= 0) {
      this.angle = 90 - unsortedAngle + 180;
    } else if (distanceX > 0 && distanceY > 0) {
      this.angle = unsortedAngle + 270;
    }

    if (isNaN(this.angle)) {
      this.angle = this.previousAngle;
    } else {
      const diff = this.angle - this.previousAngle;
      if (diff <= -270) {
        this.targetAngle += 360 + diff;
      } else if (diff >= 270) {
        this.targetAngle += diff - 360;
      } else {
        this.targetAngle += diff;
      }
    }
  }

  animate() {
    // Aproxima gradualmente a posição e o ângulo atuais do alvo
    this.currentX += (this.targetX - this.currentX) * this.positionEase;
    this.currentY += (this.targetY - this.currentY) * this.positionEase;
    this.currentAngle +=
      (this.targetAngle - this.currentAngle) * this.rotationEase;

    this.cursor.style.transform = `translate3d(${this.currentX}px, ${this.currentY}px, 0) rotate(${this.currentAngle}deg)`;

    requestAnimationFrame(() => this.animate());
  }
}

const cursor = new ArrowPointer();

document.addEventListener("mousemove", (event) => cursor.move(event));
document.addEventListener("touchmove", (event) => {
  if (event.touches[0]) cursor.move(event.touches[0]);
});

/* Header */
window.addEventListener("scroll", () => {
  const header = document.querySelector("header");
  if (!header) return;
  header.classList.toggle("scrolled", window.scrollY > 50);
});

/* Botão Light/Darkmode */
const btnTema = document.getElementById("btn-tema");
if (btnTema) {
  btnTema.addEventListener("click", () => {
    document.body.classList.toggle("light-mode");
    const modoClaroAtivo = document.body.classList.contains("light-mode");
    btnTema.textContent = modoClaroAtivo ? "🌙 Dark" : "☀️ Light";
  });
}
