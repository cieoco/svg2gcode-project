// Standalone commissioning macro: never included in a cutting program.
export function buildMach3Probe({ plate, travel, feed, retract, surface }) {
    for (const [name, value] of Object.entries({ plate, travel, feed, retract, surface })) {
        if (!Number.isFinite(value) || value < 0 || (name !== 'surface' && value === 0)) {
            throw new Error('請填入有效數字；板厚、行程、速度、退刀量必須大於零。');
        }
    }
    if (feed > 100 || travel > 30 || retract > 20) {
        throw new Error('機台驗證版限制：速度不超過 100 mm/min、行程不超過 30 mm、退刀不超過 20 mm。');
    }
    const n = value => value.toFixed(4);
    return `' MACH3 Z TOUCH OFF - COMMISSIONING ONLY
' Plate on selected reference surface. All dimensions in mm.
' Requires native MM units, G54, no tool length compensation.
' Leaves G90 G94 active, spindle and coolant OFF. Never auto starts cutting.
Function WaitMotion(seconds)
    Dim started, elapsed
    started = Timer
    Sleep(250)
    While IsMoving()
        elapsed = Timer - started
        If elapsed < 0 Then elapsed = elapsed + 86400
        If elapsed > seconds Or GetOEMLED(800) Then
            DoOEMButton(1003)
            WaitMotion = False
            Exit Function
        End If
        Sleep(20)
    Wend
    WaitMotion = Not GetOEMLED(800)
End Function

Sub Main()
    Dim startZ, targetZ, hitZ, currentZ, newZ
    If IsMoving() Or GetOEMLED(800) Then
        Message "PROBE ABORT: machine moving or reset active"
        Exit Sub
    End If
    If GetOEMLED(801) Then
        Message "PROBE ABORT: select millimetres; native units must also be MM"
        Exit Sub
    End If
    If GetOEMLED(825) Then
        Message "PROBE ABORT: probe already active"
        Exit Sub
    End If
    If MsgBox("Spindle physically stopped? Native MM units? Plate ${n(plate)} mm on surface Z${n(surface)}? Probe wiring tested? Tool above plate with ${n(travel)} mm maximum downward travel and ${n(retract)} mm upward clearance?", 1, "Verify Z probe setup") <> 1 Then Exit Sub
    Code "M5 M9"
    Code "G21 G90 G94 G40 G49 G54"
    If Not WaitMotion(10) Then Exit Sub
    startZ = GetOEMDRO(802)
    targetZ = startZ - ${n(travel)}
    ' Sentinel prevents accepting a stale result from an unsupported plugin.
    SetVar(2002, 999999)
    Code "G31 Z" & targetZ & " F${n(feed)}"
    If Not WaitMotion(${Math.ceil(travel / feed * 60 + 30)}) Then
        Message "PROBE ABORT: timeout or reset; zero unchanged"
        Exit Sub
    End If
    hitZ = GetVar(2002)
    currentZ = GetOEMDRO(802)
    ' Conservative: plugins which release the contact automatically are rejected.
    If Not GetOEMLED(825) Or hitZ >= startZ Or hitZ <= targetZ + 0.01 Or Abs(currentZ - hitZ) > 1 Then
        DoOEMButton(1003)
        Message "PROBE FAILED: contact/result invalid; zero unchanged; inspect manually"
        Exit Sub
    End If
    ' Account for motion after the latched contact; do not plunge back to contact.
    newZ = currentZ - hitZ + ${n(plate + surface)}
    SetOEMDRO(802, newZ)
    Sleep(250)
    If Abs(GetOEMDRO(802) - newZ) > 0.01 Then
        Message "PROBE FAILED: zero write not verified; inspect manually"
        Exit Sub
    End If
    Code "G0 Z" & (newZ + ${n(retract)})
    If Not WaitMotion(30) Then
        Message "PROBE STOPPED: zero was updated; retract incomplete"
        Exit Sub
    End If
    Message "PROBE DONE: G54 Z set. Remove plate and clip before machining."
End Sub
Call Main
`.replace(/\n/g, '\r\n');
}
