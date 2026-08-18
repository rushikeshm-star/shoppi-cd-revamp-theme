using System;
using System.Runtime.InteropServices;
using System.Drawing;
using System.Drawing.Imaging;

public static class VideoThumb {
  [StructLayout(LayoutKind.Sequential)]
  public struct SIZE { public int cx; public int cy; }

  [DllImport("shell32.dll", CharSet=CharSet.Unicode, PreserveSig=false)]
  static extern void SHCreateItemFromParsingName(string pszPath, IntPtr pbc, ref Guid riid, out IShellItemImageFactory ppv);

  [ComImport]
  [Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b")]
  [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IShellItemImageFactory {
    void GetImage(SIZE size, SIIGBF flags, out IntPtr phbm);
  }

  [Flags]
  enum SIIGBF {
    ResizeToFit = 0x00,
    BiggerSizeOk = 0x01,
    MemoryOnly = 0x02,
    IconOnly = 0x04,
    ThumbnailOnly = 0x08,
    InCacheOnly = 0x10,
    CropToSquare = 0x20,
    WideThumbnails = 0x40,
    IconBackground = 0x80,
    ScaleUp = 0x100
  }

  [DllImport("gdi32.dll")]
  static extern bool DeleteObject(IntPtr hObject);

  public static void Save(string inputPath, string outputPath, int width, int height) {
    var guid = typeof(IShellItemImageFactory).GUID;
    IShellItemImageFactory factory;
    SHCreateItemFromParsingName(inputPath, IntPtr.Zero, ref guid, out factory);
    IntPtr hBitmap;
    factory.GetImage(new SIZE { cx = width, cy = height }, SIIGBF.ThumbnailOnly | SIIGBF.BiggerSizeOk, out hBitmap);
    using (var bmp = Image.FromHbitmap(hBitmap)) {
      bmp.Save(outputPath, ImageFormat.Png);
    }
    DeleteObject(hBitmap);
  }
}
