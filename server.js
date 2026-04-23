const express = require("express");
require("dotenv").config(); // 🔥 cargar variables primero

const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcrypt");
const multer = require("multer");
const path = require("path");

const app = express();
app.use(cors({ origin: "*" }));
app.use(express.json());

/* =========================
   SERVIR ARCHIVOS
========================= */
app.use("/uploads", express.static("uploads"));

/* =========================
   CONFIGURACION MULTER
========================= */
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    if (file.mimetype.startsWith("image") || file.mimetype.startsWith("video")) {
      cb(null, "uploads/publicaciones");
    } else {
      cb(null, "uploads/documentos");
    }
  },
  filename: function (req, file, cb) {
    const nombre = Date.now() + path.extname(file.originalname);
    cb(null, nombre);
  },
});

const upload = multer({ storage });

/* =========================
   CONEXION A MONGODB (ATLAS)
========================= */
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("🔥 Conectado a MongoDB Atlas"))
  .catch(err => console.log("❌ Error Mongo:", err));

/* =========================
   MODELO USUARIO
========================= */
const UsuarioSchema = new mongoose.Schema({
  nombreUsuario: { type: String, required: true },
  correo: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  bibliografia: String,
  numero: String,
  fotoPerfil: String
});

const Usuario = mongoose.model("Usuario", UsuarioSchema);

/* =========================
   MODELO PUBLICACIONES
========================= */
const PublicacionSchema = new mongoose.Schema({
  usuario: String,
  texto: String,
  imagen: String,
  fecha: { type: Date, default: Date.now }
});

const Publicacion = mongoose.model("Publicacion", PublicacionSchema);

/* =========================
   REGISTRO
========================= */
app.post("/register", async (req, res) => {
  try {
    const { nombreUsuario, correo, password, bibliografia, numero } = req.body;

    const hash = await bcrypt.hash(password, 10);

    const usuario = new Usuario({
      nombreUsuario,
      correo,
      password: hash,
      bibliografia,
      numero
    });

    await usuario.save();

    res.json({ success: true, message: "Usuario registrado" });

  } catch (error) {
    if (error.code === 11000) {
      res.status(400).json({ success: false, message: "El correo ya existe" });
    } else {
      res.status(500).json({ success: false, error: error.message });
    }
  }
});

/* =========================
   LOGIN
========================= */
app.post("/login", async (req, res) => {
  try {
    const { correo, password } = req.body;

    const usuario = await Usuario.findOne({ correo });

    if (!usuario) {
      return res.status(400).json({ success: false, message: "Usuario no encontrado" });
    }

    const passwordCorrecta = await bcrypt.compare(password, usuario.password);

    if (!passwordCorrecta) {
      return res.status(400).json({ success: false, message: "Contraseña incorrecta" });
    }

    res.json({ success: true, usuario });

  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/* =========================
   FOTO DE PERFIL
========================= */
app.post("/foto-perfil", upload.single("imagen"), async (req, res) => {
  try {
    const { userId } = req.body;

    await Usuario.findByIdAndUpdate(userId, {
      fotoPerfil: req.file.path
    });

    res.json({ success: true, ruta: req.file.path });

  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/* =========================
   CREAR PUBLICACION
========================= */
app.post("/publicar", upload.single("imagen"), async (req, res) => {
  try {
    const nuevaPublicacion = new Publicacion({
      usuario: req.body.usuario,
      texto: req.body.texto,
      imagen: req.file ? req.file.path : null
    });

    await nuevaPublicacion.save();

    res.json({ success: true });

  } catch (error) {
    console.log("❌ ERROR:", error);
    res.status(500).json({ error: error.message });
  }
});

/* =========================
   OBTENER PUBLICACIONES
========================= */
app.get("/publicaciones", async (req, res) => {
  try {
    const publicaciones = await Publicacion.find().sort({ fecha: -1 });
    res.json(publicaciones);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/* =========================
   SERVIDOR
========================= */
const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 Servidor corriendo en puerto ${PORT}`);
});