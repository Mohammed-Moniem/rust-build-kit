# Native compilers, SDKs and packaging

## Windows

Native Rust MSVC builds call Microsoft's linker. Bundled SQLite and speech libraries also compile C or C++. Resource-bearing executables need the SDK resource compiler. In the Developer Command Prompt, check the actual environment.

```bat
where cl.exe
where link.exe
where rc.exe
echo %VCToolsVersion%
echo %WindowsSDKVersion%
where rustc
rustc -vV
```

The photos specify MSVC **14.44** (the compiler reports **19.44**) and the Windows 11 SDK **10.0.26100**. Native SDK libraries and headers must match the target. Prepare x86 builds on a supported 64-bit development host if your 32-bit operating system cannot host Visual Studio 2022. For ARM64 targets, select the ARM64 components and an ARM64 developer prompt.

IT can use the existing company tools or prepare a Microsoft layout on a connected Windows staging machine. On a connected preparation machine with Node, use the following command to retrieve the pinned Visual Studio **2022** bootstrapper and x64, ARM64 and x86 runtime installers into your internal staging directory. It checks the Microsoft content hashes. IT can also download the bootstrapper from Microsoft's official page.

```bat
node scripts\fetch-microsoft.mjs C:\Downloads\MicrosoftIntake
```
 From an elevated staging prompt, run the repository script with the path to that file and the intended short layout path. It requests the pinned v143 x64/x86 and ARM64 components and SDK, then invokes Microsoft's layout verification. Transfer the verified directory through your internal channel. [Microsoft bootstrapper and layout procedure](https://learn.microsoft.com/en-us/visualstudio/install/create-a-network-installation-of-visual-studio?view=vs-2022) · [Component identifiers](https://learn.microsoft.com/en-us/visualstudio/install/workload-component-id-vs-build-tools?view=vs-2022)

```bat
call scripts\prepare-msvc-layout.cmd C:\Downloads\MicrosoftIntake\vs_BuildTools.exe C:\VSLayout
```

On the offline machine IT can install those same components from the verified layout.

```bat
C:\VSLayout\vs_BuildTools.exe --noWeb --wait --add Microsoft.VisualStudio.Workload.VCTools --add Microsoft.VisualStudio.Component.VC.14.44.17.14.x86.x64 --add Microsoft.VisualStudio.Component.VC.14.44.17.14.ARM64 --add Microsoft.VisualStudio.Component.Windows11SDK.26100
```

For application packaging, a machine-installed VC++ runtime and DLLs embedded alongside the executable serve different purposes. The redist directory supplied with licensed build tools contains the approved target-specific runtime files. Resolve the application's runtime-directory setting to the matching x64, ARM64 or x86 CRT directory and preserve its redistribution notices. The general-purpose build kit carries the layout recipe. The Microsoft compiler, SDK, and app-local CRT distribution come through the company's licensed channel. [Runtime redistribution terms and locations](https://learn.microsoft.com/en-us/cpp/windows/redistributing-visual-cpp-files?view=msvc-170) · [Microsoft's runtime installers](https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist)

WiX and .NET are already in the repository. After activation, `call wix.cmd --version` should print 5.0.2. The verification project builds an unsigned test MSI. Windows Authenticode signing and any Ed25519 update-catalog signing use the company's established signing service.

## Apple Silicon

The reported company baseline is Xcode 26.1.1. IT should supply a compatible Apple-approved Xcode or Command Line Tools installation through its normal deployment process. Full Xcode is needed for workflows that specifically invoke Xcode, Metal tooling, signing or notarization tools beyond the installed command-line set. [Apple developer downloads](https://developer.apple.com/download/all/) · [Xcode and Apple SDKs agreement](https://www.apple.com/legal/sla/docs/xcode.pdf)

```sh
uname -m
xcode-select -p
xcrun --find clang
xcrun --show-sdk-path
xcrun --find lipo
```

`uname -m` should print `arm64`. The active SDK must contain headers and system libraries for native linking. The kit includes Rust's Intel standard library for universal builds. Building native C dependencies for Intel requires compiling them for the same target. Inspect both slices with `lipo -archs`.

Distribution outside the development machine may require Developer ID signing and Apple notarization. Team membership, identities, private keys, private registry tokens, trust bundles and notarization credentials are provisioned inside the organization. The company-specific package name and Jamf deployment procedure must come from IT.
