---
tags:
  - type/doc
  - domain/pc-tool
  - load/on-demand
---

(root: pc-tools.md → 빠른 도구 선택)

# 7-Zip CLI (7z.exe) — AI Agent Quick Reference

Path: `"C:\Program Files\7-Zip\7z.exe"` (v26.00 x64)
Syntax: `7z <command> [switches] <archive> [files...]`

## Commands

| Cmd | Description |
|-----|-------------|
| `a` | Add files to archive |
| `x` | Extract with full paths (preserves directory structure) |
| `e` | Extract flat (all files to one directory, no subdirs) |
| `l` | List archive contents |
| `t` | Test archive integrity |
| `d` | Delete files from archive |
| `u` | Update files in archive |
| `h` | Calculate hash values |
| `rn` | Rename files in archive |

## Supported Formats

### Compress + Extract (read/write)
7z, zip, gzip/gz/tgz, bzip2/bz2/tbz2, xz/txz, tar, wim

### Extract Only (read-only)
rar/rar5, cab, iso, dmg, vhd/vhdx, vmdk, qcow2, ext/ntfs/fat/hfs/apfs,
arj, lzh, cpio, rpm, deb, nsis, chm, msi/doc/xls/ppt (compound),
squashfs, cramfs, swf, elf, pe/exe/dll, macho, z, ppmd, xar/pkg, flv, mbr/gpt, split

## Key Switches

| Switch | Description |
|--------|-------------|
| `-o{dir}` | Output directory: `-oC:\output` (no space!) |
| `-p{pass}` | Password: `-pMySecret` (no space!) |
| `-p` | Prompt for password (interactive) |
| `-t{type}` | Archive type: `-t7z`, `-tzip`, `-ttar`, `-tgzip` |
| `-mx={0-9}` | Compression level (0=store, 1=fastest, 5=normal, 7=max, 9=ultra) |
| `-mmt={N}` | CPU threads (default: auto) |
| `-v{size}` | Split volume: `-v100m`, `-v4g`, `-v700m` |
| `-r` | Recurse subdirectories |
| `-y` | Assume Yes on all queries |
| `-sdel` | Delete source files after compression |
| `-so` | Write to stdout (pipe) |
| `-si` | Read from stdin |
| `-bb{0-3}` | Log verbosity (0=quiet, 3=verbose) |
| `-bd` | Disable progress indicator |
| `-ao{a\|s\|t\|u}` | Overwrite mode: a=all, s=skip, t=rename, u=rename existing |
| `-ssw` | Compress files open/shared by other processes |
| `-slt` | Technical info in list command |
| `-sfx` | Create self-extracting archive |
| `-stl` | Set archive timestamp from newest file |

## Wildcards & Filters

| Switch | Description |
|--------|-------------|
| `-i!{pattern}` | Include files matching pattern |
| `-x!{pattern}` | Exclude files matching pattern |
| `-ir!{pattern}` | Include recursively |
| `-xr!{pattern}` | Exclude recursively |
| `-ai!{pattern}` | Include archives matching pattern |
| `-ax!{pattern}` | Exclude archives matching pattern |

## Exit Codes

| Code | Meaning |
|------|---------|
| 0 | Success |
| 1 | Warning (non-fatal, e.g. locked files skipped) |
| 2 | Fatal error |
| 7 | Command line error (bad syntax) |
| 8 | Not enough memory |
| 255 | User stopped the process |

---

## Common Scenarios for AI Agents

### Extract downloaded archive (auto-detect format)
```bash
7z x archive.zip -oC:/output -y
7z x archive.tar.gz -oC:/temp -y && 7z x C:/temp/archive.tar -oC:/output -y
```
Note: `.tar.gz`/`.tgz` requires two-step extraction (gzip then tar).

### Extract specific files from archive
```bash
7z x archive.zip "docs/*.pdf" -oC:/output -y
7z x archive.7z -ir!*.txt -ir!*.csv -oC:/output -y
```

### Extract password-protected archive
```bash
7z x protected.zip -pMyPassword -oC:/output -y
```

### List archive contents before extracting
```bash
7z l archive.zip
7z l -slt archive.7z          # detailed technical info
```

### Create backup archive
```bash
# Fast backup (store, no compression)
7z a -mx=0 backup.7z C:/important/folder/

# Maximum compression
7z a -mx=9 -t7z backup.7z C:/project/ -xr!node_modules -xr!.git

# ZIP format for sharing
7z a -tzip -mx=5 share.zip C:/docs/
```

### Split large archive into volumes
```bash
# Create 100MB volumes
7z a -v100m backup.7z C:/large-folder/

# Extract split archive (point to first volume)
7z x backup.7z.001 -oC:/output -y
```

### Create password-protected encrypted archive
```bash
# AES-256 encryption (7z format) + encrypt filenames
7z a -t7z -mx=9 -p"SecretPass" -mhe=on secure.7z C:/private/
```

### Pipe: compress stdin / extract to stdout
```bash
# Archive from stdin
cat file.sql | 7z a -si dump.sql.7z
# Extract to stdout
7z e archive.7z file.txt -so > output.txt
```

### Delete source files after archiving
```bash
7z a -sdel archive.7z C:/temp-files/
```

### Hash files
```bash
7z h -scrcSHA256 C:/downloads/installer.exe
```

---

## Agent Execution Notes

- Always quote the 7z.exe path: `"/c/Program Files/7-Zip/7z.exe"`
- No space between switch and value: `-oC:/dir` not `-o C:/dir`
- Use `-y` to suppress interactive prompts
- Use `-bd` to suppress progress bar (cleaner log output)
- Use `-bb0` for quiet mode in scripts
- For `.tar.gz` / `.tar.xz` / `.tar.bz2`: extract twice (outer compression, then tar)
- Exit code check: `7z x archive.zip -y; echo $?` — 0 = success
- `-ssw` is useful for archiving files that may be open (logs, databases)
- Prefer `-t7z -mx=9 -mhe=on` for secure archives (AES-256 + encrypted filenames)
- Prefer `-tzip -mx=5` for archives shared with non-7zip users
