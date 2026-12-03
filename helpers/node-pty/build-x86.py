"""Build the missing Windows ia32 node-pty modules from the bundled sources.

Usage: python3 build-x86.py <node_modules directory> <Node include/node> <x86 node.lib>
                            <LLVM-MinGW bin directory> <output directory>
"""
import ast
import subprocess
import sys
from pathlib import Path

if len(sys.argv) != 6:
    raise SystemExit(__doc__)
modules, headers, node_lib, tools, output = [Path(arg).absolute() for arg in sys.argv[1:]]
output.mkdir(parents=True, exist_ok=True)
source = modules / "node-pty"
winpty = source / "deps/winpty/src"
project = ast.literal_eval((winpty / "winpty.gyp").read_text())
version = (winpty.parent / "VERSION.txt").read_text().strip()
(output / "GenVersion.h").write_text(
    f'const char GenVersion_Version[] = "{version}";\nconst char GenVersion_Commit[] = "";\n'
)
compiler = tools / "i686-w64-mingw32-clang++"


def compile_target(arguments):
    subprocess.run([
        compiler, "-std=c++17", "-O2", "-static", "-fstack-protector-strong", "-mguard=cf",
        "-Wl,--no-insert-timestamp", "-Wl,--dynamicbase", "-Wl,--nxcompat", "-s",
        *arguments,
    ], check=True)


# The source lists and defines come from the unmodified upstream GYP build description.
for target in project["targets"]:
    name = target["target_name"]
    if name not in ("winpty-agent", "winpty"):
        continue
    sources = [winpty / file for file in target["sources"] if file.endswith(".cc")]
    defines = ["-D" + flag for flag in project["target_defaults"]["defines"] + target["defines"]]
    link = ["-o", output / "winpty-agent.exe"]
    if name == "winpty":
        link = ["-shared", "-Wl,--out-implib," + str(output / "libwinpty.a"), "-o", output / "winpty.dll"]
    compile_target(["-I" + str(output), "-I" + str(winpty / "include"), *defines,
                    *sources, *target["libraries"], *link])

addons = {
    "conpty": ["conpty.cc", "path_util.cc"],
    "conpty_console_list": ["conpty_console_list.cc"],
    "pty": ["winpty.cc", "path_util.cc"],
}
for name, filenames in addons.items():
    sources = [source / "src/win" / filename for filename in filenames]
    libraries = [node_lib, "-lshlwapi"]
    if name == "pty":
        libraries.append(output / "libwinpty.a")
    compile_target([
        "-shared", "-DNAPI_CPP_EXCEPTIONS", "-D_WIN32_WINNT=0x0a00", "-DNOMINMAX",
        "-I" + str(modules / "node-addon-api"), "-I" + str(headers), "-I" + str(winpty / "include"),
        *sources, *libraries, "-o", output / (name + ".node"),
    ])
