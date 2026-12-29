use flate2::{Compression, write::GzEncoder};
use std::{
    env, fs,
    hash::{DefaultHasher, Hash, Hasher},
    io::Write,
    path::PathBuf,
};

fn main() {
    let out = PathBuf::from(env::var_os("OUT_DIR").unwrap());
    println!("cargo:rerun-if-changed=web");
    for entry in fs::read_dir("web").unwrap() {
        let entry = entry.unwrap();
        let name = entry.file_name().into_string().unwrap();
        if name.starts_with('.') || !entry.path().is_file() {
            continue;
        }
        let bytes = fs::read(entry.path()).unwrap();
        let mut hash = DefaultHasher::new();
        bytes.hash(&mut hash);
        println!("cargo:rustc-env=TAG_{name}=W/\"{:x}\"", hash.finish());
        if !name.ends_with(".webp") {
            let mut gzip = GzEncoder::new(Vec::new(), Compression::best());
            gzip.write_all(&bytes).unwrap();
            fs::write(out.join(format!("{name}.gz")), gzip.finish().unwrap()).unwrap();
        }
    }
}
